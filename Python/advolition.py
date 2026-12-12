"""
advolition: the Python library for Advolition robots.

A Python robot is a file with a function run(my), called once per turn with
your robot's view of the game, that returns one action:

    from advolition import *

    def run(my):
        return gear_up(my) or bank(my) or pick_up_here(my) or go_to(my, explore_target(my))

Names follow Python style (snake_case) but match the JavaScript helpers one
for one: findPath is find_path, bestItem is best_item, and so on. The
helpers themselves run as JavaScript, so they are as fast as in a JavaScript
robot.

Reading the game data
---------------------
`my` is the robot's scan data. Read it with either style:
    my['gameTime']  or  my.gameTime
    me(my)['items'] or  me(my).items
Field names are the game's own (camelCase), as listed under "my (myData in JavaScript)" in How
to play. Lists work like Python lists (len, for, [i], [-1], slices).

Positions
---------
Anything with x and y works as a position: a Pos(3, 4), a tuple (3, 4), a
dict {'x': 3, 'y': 4}, or a position from the game data. Two positions
compare equal if they are the same tile: here(my) == home(my).
"""

import math
import js
from pyodide.ffi import JsProxy, JsException, to_js, create_proxy

try:
    from pyodide.ffi import JsArray as _JsArray
except ImportError:  # older Pyodide
    _JsArray = None

__all__ = [
    # positions and data
    'Pos', 'pos', 'me', 'here', 'home', 'at_home', 'same_place', 'distance', 'item_named', 'items_here',
    # actions
    'Scan', 'Move', 'Attack', 'Take', 'Drop', 'Equip', 'Unequip', 'Say', 'show',
    # getting around
    'find_path', 'walking_distance', 'ticks_to_reach', 'time_for_trip', 'distance_map', 'nearest_tile', 'can_walk',
    # exploring
    'is_frontier', 'is_stale', 'patrol_target',
    # items
    'find_items', 'best_item', 'can_take', 'loot_items', 'carried_worth', 'nest_owner', 'expiring_items', 'nest_unlock_in',
    # other robots and fighting
    'other_robots', 'is_on_own_nest', 'can_hit', 'hit_damage', 'duel', 'nearest_robot',
    # timing
    'ticks_until_new_items', 'ticks_until_hub_prize', 'hub_center',
    'Memory',
    # one-line steps for common jobs
    'gear_up', 'bank', 'pick_up_here', 'go_to', 'explore_target', 'has_time', 'time_to_go_home', 'relock', 'fire_back',
    'INFINITY', 'to_py',
]

INFINITY = math.inf


# ---------------------------------------------------------------- game data

class _Obj:
    """A JavaScript object from the game, read like a dict or by attribute."""
    __slots__ = ('_js',)

    def __init__(self, obj):
        object.__setattr__(self, '_js', obj)

    def __getattr__(self, name):
        if name.startswith('__'):
            raise AttributeError(name)
        try:
            value = getattr(self._js, name)
        except AttributeError:
            raise AttributeError(_missing(self._js, name)) from None
        return _Robots(value) if name == 'robots' and isinstance(value, JsProxy) else _wrap(value)

    def __getitem__(self, key):
        if not isinstance(key, str):
            raise KeyError(f"{key!r}: game data fields are named with text, such as my['gameTime']")
        try:
            return self.__getattr__(key)
        except AttributeError as e:
            raise KeyError(str(e)) from None

    def __contains__(self, key):
        return str(key) in self._keys()

    def get(self, key, default=None):
        try:
            return self[key]
        except KeyError:
            return default

    # No items() method: a robot has a field with that name, and
    # robot.items must be the field. Use to_py(obj) for a plain dict.
    def _keys(self):
        return list(js.Object.keys(self._js))

    def keys(self):
        """The field names, so dict(obj) and `for key in obj.keys()` work."""
        return self._keys()

    def values(self):
        return [self[k] for k in self._keys()]

    def __iter__(self):
        keys = self._keys()
        # A position iterates as (x, y), like Pos and tuples: x, y = robot.pos
        if set(keys) == {'x', 'y'}:
            return iter((self._js.x, self._js.y))
        return iter(keys)

    def __len__(self):
        return len(self._keys())

    def __eq__(self, other):
        if isinstance(other, _Obj) and other._js == self._js:
            return True
        a, b = _xy(self, quiet=True), _xy(other, quiet=True)
        return a is not None and a == b

    def __hash__(self):
        xy = _xy(self, quiet=True)
        return hash(xy) if xy is not None else id(self._js)

    def __repr__(self):
        try:
            return js.JSON.stringify(self._js)
        except Exception:
            return '<game object>'

    def __setattr__(self, name, value):
        raise AttributeError("the game data can't be changed (it's a fresh copy every turn); keep your own values in variables")

    def __setitem__(self, key, value):
        self.__setattr__(key, value)

    def __delitem__(self, key):
        self.__setattr__(key, None)


class _List:
    """A JavaScript array from the game, used like a Python list."""
    __slots__ = ('_js',)

    def __init__(self, arr):
        self._js = arr

    def __len__(self):
        return self._js.length

    def __getitem__(self, i):
        if isinstance(i, slice):
            return [self[k] for k in range(*i.indices(len(self)))]
        n = self._js.length
        if i < 0:
            i += n
        if not 0 <= i < n:
            raise IndexError(f'index {i} is out of range: this list has {n} entries')
        return self._at(i)

    def _at(self, i):
        # An empty place in the list (a robot you haven't seen yet) is None.
        try:
            return _wrap(self._js[i])
        except IndexError:
            return None

    def __iter__(self):
        for i in range(self._js.length):
            yield self._at(i)

    def __contains__(self, value):
        return any(v == value for v in self)

    def __eq__(self, other):
        try:
            return list(self) == list(other)
        except TypeError:
            return False

    def index(self, value):
        for i, v in enumerate(self):
            if v == value:
                return i
        raise ValueError(f'{value!r} is not in the list')

    def count(self, value):
        return sum(1 for v in self if v == value)

    def __add__(self, other):
        return list(self) + list(other)

    def __radd__(self, other):
        return list(other) + list(self)

    def __getattr__(self, name):
        hint = {'length': ': the length of a list is len(x)', 'push': ': add to your own list with append',
                'forEach': ': use a for loop', 'find': ': use next((x for x in xs if ...), None)', 'includes': ': use x in xs'}.get(name, '')
        raise AttributeError(f"a list has no '{name}'{hint}")

    def __setitem__(self, i, value):
        raise TypeError("the game data can't be changed (it's a fresh copy every turn); copy it first: mine = list(...)")

    def __bool__(self):
        return self._js.length > 0

    def __repr__(self):
        try:
            return js.JSON.stringify(self._js)
        except Exception:
            return '<game list>'


class _Robots(_List):
    """my.robots: robot i is my.robots[i], or None if you haven't seen robot i yet."""
    __slots__ = ()

    def __getitem__(self, i):
        if isinstance(i, int) and i >= self._js.length:
            return None
        value = super().__getitem__(i)
        return value


def _wrap(value):
    if isinstance(value, JsProxy):
        if (_JsArray is not None and isinstance(value, _JsArray)) or js.Array.isArray(value):
            return _List(value)
        if getattr(value, 'typeof', 'object') == 'function':
            return value
        return _Obj(value)
    return value


def _plain(obj, convert, cache):
    # Objects that aren't plain JavaScript objects (positions from the
    # helpers) become dicts too.
    result = {}
    cache(obj, result)
    for key in js.Object.keys(obj):
        result[key] = convert(getattr(obj, key))
    return result


def to_py(value):
    """A plain Python copy of game data or of what a helper returns: dicts,
    lists, numbers and text (positions become {'x': .., 'y': ..} dicts).
    Quicker than reading the game data one value at a time when you go
    through a lot of it, such as grid = to_py(my['tileMap'])."""
    if isinstance(value, (_Obj, _List)):
        value = value._js
    if isinstance(value, Pos):
        return {'x': value.x, 'y': value.y}
    if isinstance(value, list):
        return [to_py(v) for v in value]
    if isinstance(value, JsProxy):
        return value.to_py(default_converter=_plain)
    return value


def _missing(obj, key):
    try:
        known = ', '.join(list(js.Object.keys(obj))[:14])
    except Exception:
        known = ''
    hint = f" (it has: {known})" if known else ''
    return f"no field named '{key}'{hint}. Field names are case-sensitive, such as gameTime and maxCarry"


def _unwrap(value):
    """Turns Python values into what the JavaScript helpers expect."""
    if isinstance(value, (_Obj, _List)):
        return value._js
    if isinstance(value, Memory):
        return value._js
    if isinstance(value, Pos):
        return js.Vector.new(value.x, value.y)
    if isinstance(value, tuple) and len(value) == 2:
        return js.Vector.new(value[0], value[1])
    if isinstance(value, dict):
        if set(value) == {'x', 'y'}:
            return js.Vector.new(value['x'], value['y'])
        return to_js(value, dict_converter=js.Object.fromEntries)
    return value


# ---------------------------------------------------------------- positions

class Pos:
    """A tile position. Pos(3, 4).x is 3; it also works as pos['x'] and x, y = pos.
    Pos(3, 4) + (1, 0) is Pos(4, 4); p.neighbors() lists the 8 tiles around p."""
    __slots__ = ('x', 'y')

    def __init__(self, x, y):
        self.x = x
        self.y = y

    def __getitem__(self, key):
        if key in ('x', 0):
            return self.x
        if key in ('y', 1):
            return self.y
        raise KeyError(key)

    def __iter__(self):
        yield self.x
        yield self.y

    def __eq__(self, other):
        b = _xy(other, quiet=True)
        return b is not None and (round(self.x), round(self.y)) == b

    def __hash__(self):
        return hash((round(self.x), round(self.y)))

    def __repr__(self):
        return f'Pos({self.x}, {self.y})'

    def __add__(self, other):
        x, y = _xy(other)
        return Pos(self.x + x, self.y + y)

    __radd__ = __add__

    def __sub__(self, other):
        x, y = _xy(other)
        return Pos(self.x - x, self.y - y)

    def __rsub__(self, other):
        x, y = _xy(other)
        return Pos(x - self.x, y - self.y)

    def __lt__(self, other):
        return _xy(self) < _xy(other)

    def __le__(self, other):
        return _xy(self) <= _xy(other)

    def __gt__(self, other):
        return _xy(self) > _xy(other)

    def __ge__(self, other):
        return _xy(self) >= _xy(other)

    def neighbors(self):
        """The 8 tiles around this one (some may be walls or off the map)."""
        return [Pos(self.x + dx, self.y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy]

    def distance_to(self, other):
        """Straight-line distance in tiles (not walking distance)."""
        x, y = _xy(other)
        return math.hypot(self.x - x, self.y - y)


def _xy(p, quiet=False):
    """(x, y) of anything position-like, rounded to a tile, or None."""
    try:
        if isinstance(p, (Pos, _Obj)):
            return (round(p.x), round(p.y))
        if isinstance(p, tuple) and len(p) == 2:
            return (round(p[0]), round(p[1]))
        if isinstance(p, dict):
            return (round(p['x']), round(p['y']))
        if isinstance(p, JsProxy):
            return (round(p.x), round(p.y))
    except (AttributeError, KeyError, TypeError):
        pass
    if quiet:
        return None
    raise TypeError(f'expected a position such as Pos(3, 4), (3, 4) or a position from the game data, got {p!r}')


def _pos_or_none(p):
    return None if p is None else pos(p)


def pos(p):
    """Any position-like value (a tuple, a dict, game data) as a Pos."""
    x, y = _xy(p)
    return Pos(x, y)


def me(my):
    """Your own robot: my['robots'][my['myID']]."""
    return my.robots[my.myID]


def here(my):
    """The tile your robot is on, as a Pos."""
    return pos(me(my).pos)


def home(my):
    """Your nest, as a Pos."""
    return pos(me(my).nest)


def at_home(my):
    """True if your robot is standing on its nest."""
    return here(my) == home(my)


def same_place(a, b):
    """True if a and b are the same tile."""
    return _xy(a) == _xy(b)


def distance(a, b):
    """Straight-line distance between two positions, in tiles (not walking distance)."""
    return pos(a).distance_to(b)


def item_named(my, name):
    """The first item you carry with this name, or None."""
    for item in me(my).items:
        if item.name == name:
            return item
    return None


def items_here(my, p=None):
    """The items your map shows on a tile (default: the one you're on)."""
    x, y = _xy(p if p is not None else here(my))
    return my.itemMap[x][y]


# ---------------------------------------------------------------- actions

def _name(item):
    if isinstance(item, str):
        return item
    try:
        return str(item.name)
    except AttributeError:
        raise TypeError(f'expected an item or its name (text), got {item!r}') from None


def _item_action(cls, item, index):
    return cls.new(_name(item)) if index is None else cls.new(_name(item), index)


def Scan():
    """Look around: updates your map of everything within scan range."""
    return js.Scan.new()


def Move(step):
    """Move to a neighbouring tile, such as find_path(my, target)[0]."""
    x, y = _xy(step)
    return js.Move.new(js.Vector.new(x, y))


def Attack(target):
    """Fire at a tile (with a Blaster or Railgun equipped)."""
    x, y = _xy(target)
    return js.Attack.new(js.Vector.new(x, y))


def Take(item, index=None):
    """Pick up an item on your tile (an item or its name; index picks the exact copy)."""
    return _item_action(js.Take, item, index)


def Drop(item, index=None):
    """Put down an item you carry (on your nest, that banks it)."""
    return _item_action(js.Drop, item, index)


def Equip(item, index=None):
    """Start using an item you carry, such as 'Scanner'."""
    return _item_action(js.Equip, item, index)


def Unequip(item, index=None):
    """Stop using an equipped item."""
    return _item_action(js.Unequip, item, index)


def Say(message):
    """Show a message in the arena feed."""
    return js.Say.new(str(message))


_shown = None


def show(target, note=''):
    """Show your plan in the arena (with "Show plans" ticked): a route to target, and a note.
    show(None) clears it. It doesn't change how the game plays."""
    global _shown
    if target is None:
        _shown = {'target': None, 'note': str(note)}
    else:
        x, y = _xy(target)
        _shown = {'target': {'x': x, 'y': y}, 'note': str(note)}


# ---------------------------------------------------------------- calling the JavaScript helpers

_OPTION_NAMES = {'minWorthPerBulk': 'min_worth_per_bulk', 'minWorth': 'min_worth', 'maxSteps': 'max_steps',
                 'otherRobots': 'other_robots', 'myData.robots': 'my.robots', 'this.memory': 'memory',
                 'findPath': 'find_path', 'bestItem': 'best_item', 'findItems': 'find_items',
                 'such as { min_worth: 10 }': 'such as min_worth=10', '(x, y) => true or false': '(x, y) that returns True or False'}


def _call(pyname, fn, *args):
    proxies = []

    def prep(a):
        if callable(a) and not isinstance(a, (JsProxy, Memory)):
            p = create_proxy(a)
            proxies.append(p)
            return p
        return _unwrap(a)

    try:
        return _wrap(fn(*[prep(a) for a in args]))
    except JsException as e:
        message = str(e.message) if hasattr(e, 'message') else str(e)
        jsname = message.split(':', 1)[0]
        message = message.replace(jsname + ':', pyname + ':', 1)
        for camel, snake in _OPTION_NAMES.items():
            message = message.replace(camel, snake)
        message = (message.replace('got undefined', 'got None').replace('got null', 'got None')
                   .replace('position {x, y}', 'position such as Pos(3, 4) or (3, 4)'))
        raise ValueError(message) from None
    finally:
        for p in proxies:
            p.destroy()


def _options(**kw):
    """find_items/best_item options as a JavaScript object (only the ones given)."""
    names = {'min_worth': 'minWorth', 'min_worth_per_bulk': 'minWorthPerBulk', 'max_steps': 'maxSteps',
             'raid': 'raid', 'avoid': 'avoid', 'memory': 'memory'}
    opts = js.Object.new()
    proxies = []
    for key, value in kw.items():
        if value is None:
            continue
        if key == 'avoid':
            if not callable(value):
                raise ValueError('avoid: expected a function (x, y) that returns True for tiles to keep away from, such as avoid=lambda x, y: memory.is_dangerous(my, x, y)')
            value = create_proxy(value)
            proxies.append(value)
        elif key == 'memory':
            if not isinstance(value, Memory):
                raise ValueError('memory: expected your Memory(), such as memory=memory')
            value = value._js
        setattr(opts, names[key], value)
    return opts, proxies


# ---------------------------------------------------------------- getting around

def find_path(my, target, allow_unknown=False, avoid_robots=False):
    """The quickest known walking route to target, as a list of steps (empty if there's none).
    Walk it one step at a time: Move(find_path(my, target)[0])."""
    route = _call('find_path', js.findPath, my, target, allow_unknown, avoid_robots)
    return [Pos(step.x, step.y) for step in route._js]


def walking_distance(my, target, allow_unknown=False):
    """Steps to target by the quickest known route (a diagonal counts 1.41), or INFINITY."""
    return _call('walking_distance', js.walkingDistance, my, target, allow_unknown)


def ticks_to_reach(my, target, allow_unknown=False):
    """About how many ticks the walk to target takes at your current bulk."""
    return _call('ticks_to_reach', js.ticksToReach, my, target, allow_unknown)


def time_for_trip(my, target, extra_bulk=0):
    """About how many ticks a trip to target and back home takes, carrying extra_bulk more on the way back."""
    return _call('time_for_trip', js.timeForTrip, my, target, extra_bulk)


def distance_map(my, start, allow_unknown=False):
    """Walking distances from start to every tile: distances[x][y] (INFINITY where there's no known route)."""
    return _call('distance_map', js.distanceMap, my, start, allow_unknown)


def nearest_tile(my, test, allow_unknown=False):
    """The closest tile (by walking) for which test(x, y) is True, or None."""
    return _pos_or_none(_call('nearest_tile', js.nearestTile, my, test, allow_unknown))


def can_walk(my, x, y):
    """True if you've scanned the tile at x, y and can walk on it."""
    return _call('can_walk', js.canWalk, my, x, y)


# ---------------------------------------------------------------- exploring

def is_frontier(my, x, y):
    """True for a walkable tile next to one you've never scanned: a place to explore from."""
    return _call('is_frontier', js.isFrontier, my, x, y)


def is_stale(my, x, y, age=1000):
    """True for a walkable tile you last scanned more than age ticks ago."""
    return _call('is_stale', js.isStale, my, x, y, age)


def patrol_target(my, age=1000):
    """Where to look next once everything is explored, or None."""
    return _pos_or_none(_call('patrol_target', js.patrolTarget, my, age))


# ---------------------------------------------------------------- items

def find_items(my, min_worth=None, raid=None, max_steps=None, avoid=None, memory=None, min_worth_per_bulk=None, _name='find_items'):
    """Every item you know of and could go and take, best first. Each entry has
    pos, item, steps and value (worth per step)."""
    opts, proxies = _options(min_worth=min_worth, raid=raid, max_steps=max_steps, avoid=avoid, memory=memory,
                             min_worth_per_bulk=min_worth_per_bulk)
    try:
        return _call(_name, js.findItems, my, opts)
    finally:
        for p in proxies:
            p.destroy()


def best_item(my, min_worth=None, raid=None, max_steps=None, avoid=None, memory=None, min_worth_per_bulk=None):
    """The best entry find_items finds (same options), or None."""
    found = find_items(my, min_worth=min_worth, raid=raid, max_steps=max_steps, avoid=avoid, memory=memory,
                       min_worth_per_bulk=min_worth_per_bulk, _name='best_item')
    return found[0] if len(found) > 0 else None


def can_take(my, x, y, item):
    """True unless the lock rules stop you taking item from the tile at x, y."""
    return _call('can_take', js.canTake, my, x, y, item)


def loot_items(my):
    """The items you carry but haven't equipped."""
    return _call('loot_items', js.lootItems, my)


def carried_worth(my):
    """The total worth of your loot (unequipped items you carry)."""
    return _call('carried_worth', js.carriedWorth, my)


def nest_owner(my, x, y):
    """The ID of the robot whose nest is at x, y, or -1."""
    return _call('nest_owner', js.nestOwner, my, x, y)


def expiring_items(my, within_ticks=250, min_worth=10):
    """Items on your nest whose lock runs out within within_ticks, most valuable first (each has item and index)."""
    return _call('expiring_items', js.expiringItems, my, within_ticks, min_worth)


def nest_unlock_in(my, min_worth=10):
    """Ticks until the first item on your nest can be raided: 0 if one already can, INFINITY if none would."""
    return _call('nest_unlock_in', js.nestUnlockIn, my, min_worth)


# ---------------------------------------------------------------- other robots and fighting

def other_robots(my, max_age=INFINITY):
    """The other robots you've seen that are still alive, each with age: ticks since you saw it."""
    return _call('other_robots', js.otherRobots, my, max_age)


def is_on_own_nest(robot):
    """True if robot is on its own nest (it repairs there, and destroying it earns no bounty)."""
    return _call('is_on_own_nest', js.isOnOwnNest, robot)


def can_hit(my, target):
    """True if a shot at target would get there as far as your map shows."""
    return _call('can_hit', js.canHit, my, target)


def hit_damage(my, attacker, defender):
    """The damage one hit from attacker does to defender, after shields."""
    return _call('hit_damage', js.hitDamage, my, attacker, defender)


def duel(my, other):
    """How a stand-up fight with other would go: has i_win, my_hits, their_hits, my_ticks, their_ticks."""
    d = _call('duel', js.duel, my, other)
    return _Duel(d)


class _Duel:
    __slots__ = ('i_win', 'my_hits', 'their_hits', 'my_ticks', 'their_ticks')

    def __init__(self, d):
        self.i_win = bool(d.iWin)
        self.my_hits, self.their_hits = d.myHits, d.theirHits
        self.my_ticks, self.their_ticks = d.myTicks, d.theirTicks

    def __repr__(self):
        return f'duel(i_win={self.i_win}, my_ticks={self.my_ticks}, their_ticks={self.their_ticks})'


def nearest_robot(my, max_age=30):
    """The closest other robot seen in the last max_age ticks (straight-line distance), or None."""
    best, best_d = None, INFINITY
    for robot in other_robots(my, max_age):
        d = distance(here(my), robot.pos)
        if d < best_d:
            best, best_d = robot, d
    return best


# ---------------------------------------------------------------- timing

def ticks_until_new_items(my):
    """Ticks until the next set of new items appears, or -1."""
    return _call('ticks_until_new_items', js.ticksUntilNewItems, my)


def ticks_until_hub_prize(my):
    """Ticks until the next hub prize appears, or -1."""
    return _call('ticks_until_hub_prize', js.ticksUntilHubPrize, my)


def hub_center(my):
    """The middle tile of the hub, where prizes appear, or None."""
    return _pos_or_none(_call('hub_center', js.hubCenter, my))


# ---------------------------------------------------------------- memory

class Memory:
    """Remembers where you were shot from, where a Take failed, and raids on your nest.
    Make one outside run (memory = Memory()) and call memory.update(my) first thing in run."""

    def __init__(self):
        self._js = js.Memory.new()

    def update(self, my):
        self._js.update(_unwrap(my))

    def was_just_hit(self, my, ticks=30):
        """True if you were hit in the last ticks ticks."""
        return bool(self._js.wasJustHit(_unwrap(my), ticks))

    def recent_shots(self, my, for_ticks=1500):
        """Shots at you in that time, newest first (each has pos, time, attackerID)."""
        return _wrap(self._js.recentShots(_unwrap(my), for_ticks))

    def is_dangerous(self, my, x, y, radius=4, for_ticks=1500):
        """True within radius tiles of where you were recently shot from."""
        return bool(self._js.isDangerous(_unwrap(my), x, y, radius, for_ticks))

    def take_failed_at(self, my, x, y, for_ticks=300):
        """True if a Take failed on that tile recently (locked, or gone)."""
        return bool(self._js.takeFailedAt(_unwrap(my), x, y, for_ticks))

    def was_raided(self, my, for_ticks=1500):
        """True if you noticed a raid on your nest in that time."""
        return bool(self._js.wasRaided(_unwrap(my), for_ticks))

    def recent_raids(self, my, for_ticks=1500):
        """Raids on your nest you noticed, newest first (each has time, items, worth)."""
        return _wrap(self._js.recentRaids(_unwrap(my), for_ticks))


# ---------------------------------------------------------------- one-line steps
# Each returns an action to take now, or None if it doesn't apply, so they
# chain with `or`:  return gear_up(my) or bank(my) or ...

def gear_up(my, names=('Scanner', 'Armor', 'Blaster')):
    """Equip the first of these items that you carry but haven't equipped yet."""
    for name in names:
        item = item_named(my, name)
        if item is not None and not item.isEquipped:
            return Equip(name)
    return None


def bank(my):
    """At home with loot: drop one item on your nest (it then counts for your score)."""
    if at_home(my):
        loot = loot_items(my)
        if len(loot) > 0:
            return Drop(loot[0].name)
    return None


def pick_up_here(my, min_worth=1, memory=None, extra_check=None):
    """Away from home, with room to carry: take the first item here worth at
    least min_worth that you're allowed to take. Pass memory to skip a tile
    where a Take just failed, and extra_check(item) to add your own test,
    such as lambda item: has_time(my, here(my), item.stats.bulk)."""
    robot = me(my)
    if at_home(my) or len(robot.items) >= robot.stats.maxCarry:
        return None
    x, y = _xy(here(my))
    item = next((i for i in my.itemMap[x][y] if i.stats.worth >= min_worth and can_take(my, x, y, i)), None)
    if item is None or (extra_check is not None and not extra_check(item)):
        return None
    if memory is not None and memory.take_failed_at(my, x, y):
        return None
    return Take(item.name)


def has_time(my, target, extra_bulk=0, margin=1.3, spare=100):
    """True if there's time to go to target (and pick up extra_bulk there) and still get home before the end."""
    return time_for_trip(my, target, extra_bulk) * margin + spare < my.gameTime


def time_to_go_home(my, margin=1.5, spare=100):
    """True when your robot is away and should head home now to be there when the game ends."""
    return not at_home(my) and my.gameTime < ticks_to_reach(my, home(my), True) * margin + spare


def explore_target(my, age=1000):
    """Where to explore next: the nearest edge of what you've seen, or once
    everything is explored, the place you saw longest ago (new items keep appearing)."""
    edge = nearest_tile(my, lambda x, y: is_frontier(my, x, y))
    return edge if edge is not None else patrol_target(my, age)


_bumped_at = None


def go_to(my, target, note=''):
    """One step towards target, showing the plan in the arena. It walks around
    other robots unless that's a long way round, then straight, then through
    tiles you haven't seen. Scans if there's no way (or target is None or here)."""
    global _bumped_at
    if target is None:
        return Scan()
    show(target, note)
    last = me(my).get('lastAction')
    if last is not None and last.get('command') == 'move' and last.get('status') == 'failed':
        _bumped_at = my.gameTime
    just_bumped = _bumped_at is not None and _bumped_at - my.gameTime < 100
    around = find_path(my, target, False, True)
    direct = find_path(my, target)
    route = around if len(around) > 0 and (len(direct) == 0 or just_bumped or len(around) <= len(direct) + 6) else direct
    if len(route) == 0:
        route = find_path(my, target, True)
    return Move(route[0]) if len(route) > 0 else Scan()


def relock(my, within_ticks=250, min_worth=15):
    """At home with room to carry: pick up a banked item whose lock is about to
    run out (put it down again next turn to lock it for longer)."""
    robot = me(my)
    if at_home(my) and len(robot.items) < robot.stats.maxCarry:
        expiring = expiring_items(my, within_ticks, min_worth)
        if len(expiring) > 0:
            e = expiring[0]
            return Take(e.item.name, e.index)
    return None


def fire_back(my, memory):
    """Just shot, and the shooter is in sight and you'd win the fight: shoot back."""
    if not memory.was_just_hit(my):
        return None
    hit = me(my).get('lastHit')
    shooter = my.robots[hit.attackerID] if hit is not None and hit.get('attackerID') is not None else None
    source = hit.get('from') if hit is not None else None
    if source is not None and shooter is not None and duel(my, shooter).i_win and can_hit(my, source):
        return Attack(source)
    return None

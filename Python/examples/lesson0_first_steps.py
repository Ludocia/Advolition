# Tutorial lesson 0 in Python: visit the four corners, scanning as you go,
# and go home near the end of the game.
from advolition import *

turns = 0           # variables made outside run keep their values between turns
scan_every = 4
places = [Pos(3, 3), Pos(21, 3), Pos(21, 21), Pos(3, 21)]
next_place = 0


def run(my):
    global turns, next_place
    turns = turns + 1

    # 1. Put on gear.
    for item in me(my)['items']:
        if item['name'] in ['Scanner', 'Armor', 'Blaster'] and not item['isEquipped']:
            return Equip(item['name'])

    # 2. Scan every few turns.
    if turns % scan_every == 0:
        return Scan()

    # 3. Near the end of the game, go home. gameTime counts down to 0.
    if my['gameTime'] < 1500:
        return walk_to(my, home(my), 'home')

    # 4. Walk to the next place; once there (or if there's no way), move on.
    place = places[next_place]
    if here(my) == place or len(find_path(my, place, True)) == 0:
        next_place = (next_place + 1) % len(places)
        return Scan()
    return walk_to(my, place, 'place ' + str(next_place + 1))


def walk_to(my, target, note):
    show(target, note)
    route = find_path(my, target, True)
    if len(route) == 0:
        return Scan()
    return Move(route[0])

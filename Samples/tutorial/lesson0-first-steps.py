# Lesson 0: First steps
#
# @name First Steps
# @description Tutorial lesson 0. Plain Python: visit the corners, then go home.
# @designer Advolition tutorial
# @version 2.0
#
# WHAT THIS LESSON TEACHES
# Variables, if/else, lists, a for loop and a function of your own, in
# plain Python. (lesson0-first-steps.js is the same robot in JavaScript.)
#
# The game calls your function run(my) every time your robot is ready to
# act. my is everything your robot knows (its map, its items, the time
# left), read like a dictionary: my['gameTime'] is the ticks left in the
# game. me(my) is your own robot, and me(my)['items'] the items it carries.
# run returns ONE action:
#     Equip('Scanner')   put on an item it carries
#     Scan()             look around (a robot only knows what it has scanned)
#     Move(step)         take one step
# Each action takes a little time (a few ticks), then the game calls run again.
#
# This robot:
#   1. puts on its Scanner, Armor and Blaster,
#   2. scans every few turns,
#   3. goes home when the game is nearly over (a robot and what it carries
#      only count for its score if it's home when the game ends),
#   4. otherwise walks to the places in its list, one after another.
# It doesn't pick anything up: the robots in the next lessons do.
#
# TRY THIS (after each change, press Apply changes, then pick Gatherer from
# Test against on the slot: it plays 10 battles and says what changed)
# - Variables: change scan_every from 4 to 2, or to 8, and watch the small
#   map in the robot's panel under the arena fill in faster or slower.
#   Test against shows how much of the map it saw ("Map seen").
# - Lists: add places to the list, such as Pos(12, 12) (the middle of the
#   map), or change their order.
# - if/else: change 1500 in step 3 to 300. Does the robot still get home in
#   time? "Away from home at the end" in Test against tells you.
# - print: add print('heading for', place) before the last return. What it
#   prints appears in the robot's log under the arena.
#
# global: variables made outside run keep their values from turn to turn.
# To change one inside run, name it on a "global" line first, as below.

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

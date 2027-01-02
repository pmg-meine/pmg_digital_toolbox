import mbot2
import mbuild
import time
import _robot
from _graphics import display, console, screen, background, sketch, sprite, linechart, barchart, table, _rgb

def get_rotation(axis):
    if axis != "z":
        raise ValueError("Die Simulation unterstützt nur die z-Achse")
    return _robot.read(4)

def reset_rotation(axis="all"):
    if axis not in ("all", "z"):
        raise ValueError("Die Simulation unterstützt nur die z-Achse")
    _robot.write(4, 0)

def get_yaw():
    return round((_robot.read(26) + 180) % 360 - 180)

def reset_yaw():
    _robot.write(26, 0)

class _Timer:
    _start = 0

    def get(self):
        return time.time() - self._start

    def reset(self):
        self._start = time.time()

class _Controller:
    keys = ("a", "b", "up", "down", "left", "right", "middle")

    def is_press(self, name):
        return bool(int(_robot.read(27)) & (1 << self.keys.index(name.lower())))

class _Led:
    def on(self, r, g=0, b=0, id="all"):
        rgb = _rgb(r, g, b)
        if id != "all" and id not in range(1, 6):
            raise ValueError("LED 1 bis 5 erwartet")
        for number in range(1, 6):
            if id == "all" or id == number:
                _robot.write(29 + number, rgb)

    def off(self, id="all"):
        self.on(0, 0, 0, id)

led = _Led()
controller = _Controller()
timer = _Timer()

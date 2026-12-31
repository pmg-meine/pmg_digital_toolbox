import mbot2
import mbuild
import time
import _robot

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

class _Display:
    def clear(self):
        self.labels = {}
        _robot.display("")

    def show_label(self, message, size=16, x="center", y=None, index=0):
        self.labels[index] = str(message)[:256]
        _robot.display("\n".join(self.labels.values())[-512:])

class _Console:
    _text = ""

    def print(self, message):
        self._text = (self._text + str(message))[-512:]
        _robot.display(self._text)
        print(message, end="")

    def println(self, message=""):
        self.print(str(message) + "\n")

    def clear(self):
        self._text = ""
        display.clear()

class _Led:
    def on(self, r, g=0, b=0, id="all"):
        if isinstance(r, str):
            colors = {"red":0xff0000, "green":0x00ff00, "blue":255, "yellow":0xffff00,
                      "white":0xffffff, "cyan":65535, "purple":0xff00ff, "orange":0xff8000,
                      "r":0xff0000, "g":0x00ff00, "b":255, "black":0,
                      "y":0xffff00, "c":65535, "p":0xff00ff, "w":0xffffff, "k":0}
            rgb = colors[r.lower()]
        else:
            rgb = 0
            for value in (r, g, b):
                rgb = rgb * 256 + max(0, min(int(value), 255))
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
display = _Display()
display.clear()
console = _Console()

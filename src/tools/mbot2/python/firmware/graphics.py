# Private, synchronous commands to the worker's logical display.
import _robot
import time
import math

def _send(op, *values, text=""):
    _robot.display(op + " " + " ".join(str(v) for v in values) + "|" + str(text)[:2048])

def _limit(value, low, high):
    return min(high, max(low, int(value)))

def _rgb(r, g=None, b=None):
    if isinstance(r, str):
        colors = {"red":0xff0000, "green":0x00ff00, "blue":255, "yellow":0xffff00,
                  "white":0xffffff, "cyan":65535, "purple":0xff00ff, "orange":0xff8000, "o":0xff8000,
                  "r":0xff0000, "g":0x00ff00, "b":255, "black":0,
                  "y":0xffff00, "c":65535, "p":0xff00ff, "w":0xffffff, "k":0}
        return colors[r.lower()]
    if isinstance(r, (tuple, list)):
        return _rgb(*r)
    if g is None and b is None:
        return int(r) & 0xffffff
    return (_limit(r, 0, 255) << 16) | (_limit(g, 0, 255) << 8) | _limit(b, 0, 255)

def _font(size):
    if size not in (12, 16, 24, 32):
        raise ValueError("Schriftgröße 12, 16, 24 oder 32 erwartet")
    return int(size)

class _Display:
    _brush = 0xffffff
    _size = 16
    _brightness = 100

    def clear(self):
        console._text = ""
        screen._color = 0
        _send("clear")

    def set_font(self, size):
        self._size = _font(size)

    def set_brush(self, *color):
        self._brush = _rgb(*color)

    def show_label(self, message, size=None, x="center", y=None, index=0):
        horizontal = vertical = 0
        if isinstance(x, str):
            positions = ("top_left", "top_mid", "top_right", "mid_left", "center",
                         "mid_right", "bottom_left", "bottom_mid", "bottom_right")
            position = positions.index(x)
            horizontal, vertical = position % 3, position // 3
            x = y = 0
        if index not in range(8):
            raise ValueError("Beschriftung 0 bis 7 erwartet")
        _send("label", int(index), self._size if size is None else _font(size),
              self._brush, int(x), int(y), horizontal, vertical, text=message)

    def clear_label(self, index=0):
        _send("erase", int(index))

    def rotate_to(self, angle):
        if angle not in (-180, -90, 0, 90, 180):
            raise ValueError("Drehung in 90-Grad-Schritten erwartet")
        _send("rotate", angle)

    def set_bri(self, value):
        self._brightness = _limit(value, 0, 100)
        _send("brightness", self._brightness)

    def get_bri(self):
        return self._brightness

    def get_width(self):
        return 128

    get_height = get_width

    def on(self):
        _send("power", 1)

    def off(self):
        _send("power", 0)

    def render(self):
        _send("render")

    def set_render_mode(self, automatic):
        _send("auto", int(bool(automatic)))

class _Console:
    _size = 16
    _text = ""
    _visible = True
    _max_len = 2048

    def set_font(self, size):
        self._size = _font(size)

    def set_text_max_len(self, length):
        self._max_len = _limit(length, 1, 2048)

    def print(self, message):
        text = str(message)
        print(text, end="")
        self._text = (self._text + text[-self._max_len:])[-self._max_len:]
        self.show()

    def println(self, message=""):
        self.print(str(message) + "\n")

    def update(self):
        width = 210 // self._size
        rows = []
        visible = 128 // self._size
        for line in self._text.split("\n")[-visible:]:
            for i in range(0, max(1, len(line)), width):
                rows.append(line[i:i+width])
        text = "\n".join(rows[-visible:])
        _send("console", self._size, display._brush, text=text if self._visible else "")

    def clear(self):
        self._text = ""
        self.update()

    def show(self):
        self._visible = True
        self.update()

    def hide(self):
        self._visible = False
        self.update()

class _Screen:
    _color = 0

    def set_background_color(self, *color):
        self._color = _rgb(*color)
        self.clean()

    def get_background_color(self):
        return self._color

    def clean(self):
        _send("fill", self._color)

    def fill(self, *color):
        _send("fill", _rgb(*color))

    def set_pixel(self, x, y, *color):
        # A packed pixel needs no string formatting or command allocation.
        if 0 <= x < 128 and 0 <= y < 128:
            _robot.write(100 + int(x) + 128 * int(y), _rgb(*color))

    def get_color(self, x, y):
        return self._pixel(x, y, 100)

    def get_background_pixel(self, x, y):
        return self._pixel(x, y, 16484)

    def _pixel(self, x, y, base):
        if 0 <= x < 128 and 0 <= y < 128:
            return int(_robot.read(base + int(x) + 128 * int(y)))
        return -1

    def is_color(self, x, y, *color):
        return self.get_color(x, y) == _rgb(*color)

    def render(self):
        display.render()

    def enable_autorender(self):
        display.set_render_mode(True)

    def disable_autorender(self):
        display.set_render_mode(False)

class _Sketch:
    def __init__(self):
        self.reset()

    def reset(self):
        self._x = self._y = 64
        self._angle = 90
        self._down = False
        self._color = 0xffffff
        self._width = self._speed = 1

    def clear(self):
        _send("wipe")

    def start(self):
        self._down = True

    def end(self):
        self._down = False

    def is_start(self):
        return self._down

    def set_color(self, *color):
        self._color = _rgb(*color)

    def set_size(self, size):
        self._width = _limit(size, 1, 10)

    def get_size(self):
        return self._width

    def set_speed(self, speed):
        self._speed = _limit(speed, 1, 10)

    def set_angle(self, angle):
        self._angle = angle % 360

    set_heading = set_angle

    def get_angle(self):
        return round(self._angle) % 360

    heading = get_angle

    def cw(self, angle):
        self.set_angle(self._angle + angle)

    def ccw(self, angle):
        self.cw(-angle)

    def get_x(self):
        return round(self._x)

    def get_y(self):
        return round(self._y)

    def set_position(self, x, y):
        self._x, self._y = x, y

    def set_x(self, x):
        self._x = x

    def set_y(self, y):
        self._y = y

    def move_to(self, x, y):
        start_x, start_y = self._x, self._y
        dx, dy = x - start_x, y - start_y
        steps = 1
        if self._down and self._speed < 10:
            steps = _limit(max(abs(dx), abs(dy)) / self._speed, 1, 128)
        for i in range(1, steps + 1):
            px, py = start_x + dx * i / steps, start_y + dy * i / steps
            if self._down:
                _send("pen", self.get_x(), self.get_y(), round(px), round(py), self._color, self._width)
            self.set_position(px, py)
            if i < steps:
                time._tick()

    def move_x(self, step):
        self.move_to(self._x + step, self._y)

    def move_y(self, step):
        self.move_to(self._x, self._y + step)

    def move(self, step):
        angle = self._angle * math.pi / 180
        self.move_to(self._x + step * math.sin(angle), self._y - step * math.cos(angle))

    forward = move

    def backward(self, step):
        self.move(-step)

    def circle(self, radius, angle=360):
        start = self._angle
        radians = start * math.pi / 180
        cx = self._x + radius * math.cos(radians)
        cy = self._y + radius * math.sin(radians)
        steps = _limit(abs(angle) / 4, 1, 720)
        for i in range(1, steps + 1):
            self.set_angle(start + angle * i / steps)
            radians = self._angle * math.pi / 180
            self.move_to(cx - radius * math.cos(radians), cy - radius * math.sin(radians))

class _Chart:
    def __init__(self, kind):
        self._kind = kind

    def _command(self, action, a=0, b=0):
        _send(self._kind, float(a), float(b), display._brush, text=action)

    def add(self, value):
        self._command("add", value)

    add_data = add

    def set_data(self, data, index=None):
        if index is not None:
            self._command("set", data, int(index))
            return
        self.clear_data()
        for value in data:
            self._command("append", value)

    def set_range(self, low, high):
        if high <= low:
            raise ValueError("Die Obergrenze muss größer als die Untergrenze sein")
        self._command("range", low, high)

    def show(self):
        self._command("show")

    update = show

    def hide(self):
        self._command("hide")

    def clear_data(self):
        self._command("clear")

class _LineChart(_Chart):
    def set_step(self, step):
        self._command("step", 0, _limit(step, 1, 128))

class _Table:
    MAX_ROW = 4
    MAX_COLUMN = 3

    def add(self, row, column, value):
        if not (1 <= row <= 4 and 1 <= column <= 3):
            raise ValueError("Zeile 1 bis 4 und Spalte 1 bis 3 erwartet")
        _send("cell", int(row), int(column), display._brush, text=value)

    def clear_data(self):
        _send("table", text="clear")

    def show(self):
        _send("table", text="show")

    def hide(self):
        _send("table", text="hide")

display = _Display()
screen = background = _Screen()
console = _Console()
sketch = _Sketch()
linechart = _LineChart("line")
barchart = _Chart("bar")
table = _Table()

class sprite:
    _slots = [False] * 8

    def __init__(self):
        if False not in self._slots:
            raise MemoryError("Höchstens acht Zeichenflächen")
        self._id = self._slots.index(False)
        self._slots[self._id] = True
        self._stroke = 0xffffff
        self._weight = 1
        self._fill = -1
        self._draw("resize", 128, 128)

    def _draw(self, action, *points):
        if self._id is None:
            raise ValueError("Zeichenfläche wurde gelöscht")
        if len(points) > 256:
            raise ValueError("Höchstens 128 Punkte")
        _send("sprite", self._id, self._stroke, self._weight, self._fill,
              *(int(v) for v in points), text=action)

    def set_position(self, x, y):
        self._draw("move", x, y)

    def set_size(self, percent):
        if percent <= 0:
            raise ValueError("Größe über 0 Prozent erwartet")
        self._draw("scale", percent)

    def show(self):
        self._draw("visible", 1)

    def hide(self):
        self._draw("visible", 0)

    def delete(self):
        self._draw("delete")
        self._slots[self._id] = False
        self._id = None

    def set_color(self, *color):
        self._stroke = _rgb(*color)

    def set_brush(self, *color):
        self.set_color(*color)

    def set_stroke(self, width):
        self._weight = _limit(width, 1, 128)

    def set_fill(self, *color):
        self._fill = _rgb(*color)

    def close_color(self):
        self._fill = -1

    def close_brush(self):
        self._stroke = -1

    def set_pixel(self, x, y, *color):
        _send("sprite", self._id, _rgb(*color), 1, -1, int(x), int(y), text="pixel")

    def draw_pixel(self, pixels, x_size=16, y_size=16):
        w, h = _limit(x_size, 1, 128), _limit(y_size, 1, 128)
        self._draw("resize", w, h)
        for i in range(min(len(pixels), w * h)):
            self.set_pixel(i % w, i // w, pixels[i])

    def draw_line(self, x, y, end_x, end_y):
        self._draw("line", x, y, end_x, end_y)

    def draw_polyline(self, points):
        self._draw("line", *(v for point in points for v in point))

    def draw_triangle(self, x1, y1, x2, y2, x3, y3):
        self._draw("polygon", x1, y1, x2, y2, x3, y3)

    def draw_rectangle(self, x, y, width, height):
        self._draw("rect", x, y, width, height)

    def draw_ellipse(self, x, y, rx, ry):
        self._draw("ellipse", x, y, abs(rx), abs(ry))

    def draw_circle(self, x, y, radius):
        self.draw_ellipse(x, y, radius, radius)

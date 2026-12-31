from _robot import read

def _check(index):
    if index != 1:
        raise ValueError("Im Simulator ist nur Sensor 1 angeschlossen")

class _Ultrasonic:
    def get(self, index=1):
        _check(index)
        return max(3, read(6))

class _Quad:
    _names = ("L2", "L1", "R1", "R2")
    _colors = ("unknown", "black", "white", "red", "green", "blue", "yellow", "cyan", "purple")

    def _channel(self, ch, index):
        _check(index)
        if ch in (4, 3, 2, 1):
            return 4 - ch
        if str(ch).upper() in self._names:
            return self._names.index(ch.upper())
        raise ValueError("Bodensensor L2, L1, R1 oder R2 erwartet")

    def is_line(self, ch, index=1):
        if ch == "any":
            return any(self.is_line(name, index) for name in self._names)
        return bool(read(14 + self._channel(ch, index)))

    def is_background(self, ch, index=1):
        if ch == "any":
            return any(self.is_background(name, index) for name in self._names)
        return not self.is_line(ch, index)

    def get_line_sta(self, position="all", index=1):
        if isinstance(position, int):
            index, position = position, "all"
        channels = {"all": self._names, "left": ("L2","L1"), "middle": ("L1","R1"), "right": ("R1","R2")}
        result = 0
        for ch in channels[position]:
            result = 2 * result + int(self.is_background(ch, index))
        return result

    def get_color(self, ch, index=1):
        return int(read(10 + self._channel(ch, index)))

    def get_color_sta(self, ch, index=1):
        detected = self._colors[int(read(18 + self._channel(ch, index)))]
        if detected != "unknown":
            return detected
        # Der Simulationskern erkennt nur Grundfarben, Schwarz und Weiß.
        r, g, b = self.get_red(ch), self.get_green(ch), self.get_blue(ch)
        if min(r, g) >= 100 and min(r, g) - b >= 45:
            return "yellow"
        if min(g, b) >= 100 and min(g, b) - r >= 45:
            return "cyan"
        if min(r, b) >= 100 and min(r, b) - g >= 45:
            return "purple"
        return detected

    def is_color(self, color, ch, index=1):
        if ch == "any":
            return any(self.is_color(color, name, index) for name in self._names)
        name = color.lower()
        if len(name) == 1 and name in "kwrgbycp":
            name = self._colors[1 + "kwrgbycp".index(name)]
        return self.get_color_sta(ch, index) == name

    def get_red(self, ch, index=1):
        return self.get_color(ch, index) >> 16

    def get_green(self, ch, index=1):
        return (self.get_color(ch, index) >> 8) & 255

    def get_blue(self, ch, index=1):
        return self.get_color(ch, index) & 255

    def get_gray(self, ch, index=1):
        return round(read(22 + self._channel(ch, index)) * 100 / 255)

    def get_light(self, ch, index=1):
        return self.get_gray(ch, index)

ultrasonic2 = _Ultrasonic()
quad_rgb_sensor = _Quad()

import shapes from './shapes.py?raw';

export const displayExamples = {
  hello: {
    title: 'Hallo CyberPi',
    source: `import cyberpi

cyberpi.screen.enable_autorender()
d = cyberpi.display
d.clear()
cyberpi.background.fill(0, 0, 255)
cyberpi.sketch.clear()
d.set_brush(255, 255, 0)
d.show_label("Hallo", 16, "top_mid", index=0)
d.set_brush(255, 255, 255)
d.show_label("CyberPi", 24, "center", index=1)
d.set_brush(0, 220, 255)
d.show_label("Grüße!", 16, "bottom_mid", index=2)
`,
  },
  shapes: {
    title: 'Geometrische Formen',
    source: `import cyberpi

cyberpi.screen.enable_autorender()
${shapes}
zeichenstil[2] = 2
zeichne_form("Linie", 8, 10, 120, 10)
zeichenstil[0] = (0, 220, 255)
zeichne_form("Rechteck", 10, 24, 45, 36)
zeichenstil[3] = True
zeichenstil[1] = (0, 0, 255)
zeichne_form("Kreis", 93, 42, 20)
zeichenstil[0] = (255, 255, 0)
zeichenstil[1] = (255, 128, 0)
zeichne_form("Dreieck", 18, 115, 64, 70, 110, 115)
`,
  },
  polygon: {
    title: 'Quadrat und Vielecke',
    source: `import cyberpi

cyberpi.screen.enable_autorender()
stift = cyberpi.sketch
stift.set_speed(10)
stift.set_size(2)

def vieleck(ecken, seite):
    stift.start()
    for i in range(ecken):
        stift.move(seite)
        stift.cw(360 / ecken)
    stift.end()

stift.set_color(0, 220, 255)
stift.move_to(14, 14)
vieleck(4, 40)
stift.set_color(255, 255, 0)
stift.move_to(74, 66)
vieleck(6, 24)
`,
  },
  spiral: {
    title: 'Farbige Spirale',
    source: `import cyberpi, time

cyberpi.screen.enable_autorender()
stift = cyberpi.sketch
stift.set_speed(10)
stift.set_size(2)
stift.start()
for laenge in range(2, 89, 2):
    stift.set_color(2 * laenge, 110, 255)
    stift.move(laenge)
    stift.cw(91)
    time.sleep(0.03)
`,
  },
  drawJoystick: {
    title: 'Zeichnen mit dem Joystick',
    source: `import cyberpi, event

cyberpi.screen.enable_autorender()
stift = cyberpi.sketch
stift.set_speed(10)
stift.set_size(2)
stift.set_color(0, 220, 255)
stift.start()

@event.is_press("up")
def oben():
    stift.move_y(-8)

@event.is_press("down")
def unten():
    stift.move_y(8)

@event.is_press("left")
def links():
    stift.move_x(-8)

@event.is_press("right")
def rechts():
    stift.move_x(8)

@event.is_press("a")
def farbe():
    stift.set_color(255, 255, 0)

@event.is_press("b")
def loeschen():
    stift.clear()
`,
  },
  meter: {
    title: 'Ultraschall-Abstandsmesser',
    source: `import cyberpi, mbuild, time

cyberpi.linechart.set_step(5)
cyberpi.display.show_label("Abstand (cm)", 16, "top_mid", index=0)
while True:
    abstand = round(mbuild.ultrasonic2.get(1))
    cyberpi.display.show_label(abstand, 24, 42, 20, index=1)
    cyberpi.display.set_brush(0, 220, 255)
    # Platz für die Beschriftung lassen
    cyberpi.linechart.add(abstand / 6)
    time.sleep(0.2)
`,
  },
  table: {
    title: 'Sensordaten in einer Tabelle',
    source: `import cyberpi, mbuild, mbot2, time

tabelle = cyberpi.table
cyberpi.display.set_brush(0, 220, 255)
tabelle.add(1, 1, "cm")
tabelle.add(2, 1, "L1")
tabelle.add(3, 1, "EM1")
cyberpi.display.set_brush(255, 255, 255)
while True:
    tabelle.add(1, 2, round(mbuild.ultrasonic2.get(1)))
    tabelle.add(2, 2, round(mbuild.quad_rgb_sensor.get_gray("L1", 1) * 255 / 100))
    tabelle.add(3, 2, round(mbot2.EM_get_angle("EM1")))
    time.sleep(0.25)
`,
  },
};

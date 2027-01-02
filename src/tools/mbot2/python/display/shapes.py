# Linienfarbe, Füllfarbe, Strichbreite, Füllung
zeichenstil = [(255, 255, 255), (0, 170, 255), 1, False]

def zeichne_form(art, x, y, a, b=0, c=0, d=0):
    import math
    stift = cyberpi.sketch
    rand, farbe, breite, fuellen = zeichenstil
    if art == "Linie":
        punkte = [(x, y), (a, b)]
    elif art == "Dreieck":
        punkte = [(x, y), (a, b), (c, d)]
    elif art == "Rechteck":
        punkte = [(x, y), (x+a-1, y), (x+a-1, y+b-1), (x, y+b-1)]
    else:
        if art == "Kreis":
            b = a
        punkte = []
        for i in range(48):
            winkel = i * math.pi / 24
            punkte.append((round(x + a * math.cos(winkel)), round(y + b * math.sin(winkel))))
    stift.set_speed(10)
    if art != "Linie":
        punkte.append(punkte[0])
        if fuellen:
            stift.set_size(1)
            stift.set_color(*farbe)
            for zeile in range(128):
                schnitte = []
                for i in range(1, len(punkte)):
                    x1, y1 = punkte[i-1]
                    x2, y2 = punkte[i]
                    if (y1 > zeile) != (y2 > zeile):
                        schnitte.append(round(x1 + (zeile-y1)*(x2-x1)/(y2-y1)))
                if schnitte:
                    stift.end()
                    stift.move_to(min(schnitte), zeile)
                    stift.start()
                    stift.move_to(max(schnitte), zeile)
    stift.end()
    stift.set_size(breite)
    stift.set_color(*rand)
    stift.move_to(*punkte[0])
    stift.start()
    for punkt in punkte[1:]:
        stift.move_to(*punkt)
    stift.end()

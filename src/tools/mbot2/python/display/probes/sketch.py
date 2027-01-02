import cyberpi
p = cyberpi.sketch

def stand():
    print(p.get_x(), p.get_y(), p.get_angle(), p.get_size(), p.is_start())

stand()
p.set_color(255, 255, 0)
p.start()
p.move(20)
stand()
p.cw(90)
p.set_speed(10)
p.circle(16, 90)
p.end()
stand()
p.move_to(132, 64)
stand()

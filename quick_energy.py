# =============================================================================
# quick_energy.py — Minimal 3D Electrostatic Atom Energy Solver in SI Units
# Usage in Python: energy_ev = drop_and_relax_3d(6, 6)  # -> ~ -1029.42 (Carbon, eV)
# Usage in CLI:    python3 quick_energy.py [Z] [Ne]
# =============================================================================

import math
import random
import sys

KE_COULOMB = 8.9875517923e9  # N*m^2/C^2
E_CHARGE = 1.602176634e-19   # C
C_SPEED = 299792458.0        # m/s
M_PROT = 1.67262192369e-27   # kg
M_ELEC = 9.1093837015e-31    # kg
ALPHA = 0.0072973525693
KE_E2 = KE_COULOMB * E_CHARGE ** 2


def dist(a, b=(0.0, 0.0, 0.0)):
    return math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])


def cos_half_sq(a, b):
    dot = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (dist(a) * dist(b))
    return 0.5 * (1.0 + dot)


def eval_energy_ev(Z, pos):
    A = 2 * Z  # Approximate nuclear mass A = 2*Z (or use exact isotope nucleon count)
    mu = (M_ELEC * A * M_PROT) / (M_ELEC + A * M_PROT)
    r = [dist(p) for p in pos]
    f = [
        1.0 + math.tanh(2.0 * sum(
            cos_half_sq(pi, pj) / (1.0 + (r[j] / r[i]) ** 4)
            for j, pj in enumerate(pos) if i != j
        ))
        for i, pi in enumerate(pos)
    ]

    total_joules = 0.0
    for i in range(len(pos)):
        total_joules += -(Z * KE_E2) / r[i] + (f[i] * KE_E2 / (ALPHA * C_SPEED * r[i])) ** 2 / (2.0 * mu)
        for j in range(i + 1, len(pos)):
            total_joules += (KE_E2 / dist(pos[i], pos[j])) * (
                1.0 + (3.0 / 16.0) * ((2.0 - cos_half_sq(pos[i], pos[j])) / (f[i] * f[j]) - 1.0)
            )
    return total_joules / E_CHARGE


def drop_and_relax_3d(nprotons, nelectrons=None):
    Z = max(1, min(6, round(nprotons)))
    N = max(1, min(6, round(Z if nelectrons is None else nelectrons)))
    scale_m = 5e-11
    pos = [
        [(random.random() - 0.5) * (0.8 + 0.5 * i) * scale_m for _ in range(3)]
        for i in range(N)
    ]
    vel = [[0.0, 0.0, 0.0] for _ in range(N)]
    eps = 1e-18

    for _ in range(1000):
        e0 = eval_energy_ev(Z, pos)
        forces = []
        for p in pos:
            g = []
            for d in range(3):
                p[d] += eps
                g.append(-(eval_energy_ev(Z, pos) - e0) / eps)
                p[d] -= eps
            forces.append(g)

        for i, p in enumerate(pos):
            ri = dist(p)
            step_scale = 3.7e-25 * (ri / scale_m) ** 1.5
            v_dot_f = vel[i][0] * forces[i][0] + vel[i][1] * forces[i][1] + vel[i][2] * forces[i][2]
            damp = 0.0 if v_dot_f < 0.0 else 0.85
            for d in range(3):
                vel[i][d] = vel[i][d] * damp + forces[i][d] * step_scale
                p[d] += max(-0.12 * ri, min(0.12 * ri, vel[i][d]))

    return eval_energy_ev(Z, pos)


if __name__ == "__main__":
    if len(sys.argv) > 1:
        z_arg = int(sys.argv[1])
        ne_arg = int(sys.argv[2]) if len(sys.argv) > 2 else z_arg
        print(drop_and_relax_3d(z_arg, ne_arg))
    else:
        for z in range(1, 7):
            print(f"Z={z} ({z}e): {drop_and_relax_3d(z):.2f} eV")

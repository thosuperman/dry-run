"""Grid geometry shared by the engine and (mirrored) by the web app. Units: centimetres."""
import numpy as np

CELL = 150.0          # cm per grid cell
OFFSET = 2048         # cell index offset so ids stay positive
STRIDE = 4096         # cells per row in the id space
SECONDS = 90          # analysed seconds after barriers drop
R_NEAR = 800.0        # cm: a defender this close counts as contact regardless of sightline
GAP = 4.0             # s: max bracket between observations for a position to count as observed


def cell_id(x, y):
    """Integer cell id for coordinates (scalar or numpy arrays)."""
    cx = np.floor(np.asarray(x, dtype=float) / CELL).astype(np.int64) + OFFSET
    cy = np.floor(np.asarray(y, dtype=float) / CELL).astype(np.int64) + OFFSET
    return cx * STRIDE + cy


def pair_key(a, b):
    """Order-independent key for a pair of cell ids (fits in 53 bits, safe as a JS number)."""
    a = np.asarray(a, dtype=np.int64); b = np.asarray(b, dtype=np.int64)
    lo = np.minimum(a, b); hi = np.maximum(a, b)
    return lo * (1 << 24) + hi


NEIGHBOURS = [dx * STRIDE + dy for dx in (-1, 0, 1) for dy in (-1, 0, 1)]
# Gunfire in the first seconds after the barriers drop is spawn-to-spawn wallbang spray (mostly Odin, ~40 m,
# damage only). It is real fire but not a line of sight, so it is left out of the sightline graph.
SPAWN_GUARD = 2.0

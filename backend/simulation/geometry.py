"""
Procedural geometry generators for structural simulation.
Each returns (vertices_ndarray, edges_list).
"""
import numpy as np


def make_cube():
    vertices = np.array([
        [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
        [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
    ], dtype=float)
    edges = [
        [0, 1], [1, 2], [2, 3], [3, 0],
        [4, 5], [5, 6], [6, 7], [7, 4],
        [0, 4], [1, 5], [2, 6], [3, 7],
    ]
    return vertices, edges


def make_bridge_truss(num_bays=6, bay_width=2.0, height=1.5):
    """Pratt truss bridge. For num_bays=6: 14 vertices, ~37 edges."""
    vertices = []
    # Bottom chord
    for i in range(num_bays + 1):
        vertices.append([i * bay_width, 0.0, 0.0])
    # Top chord
    for i in range(num_bays + 1):
        vertices.append([i * bay_width, height, 0.0])

    n = num_bays + 1
    edges = []
    # Bottom chord
    for i in range(num_bays):
        edges.append([i, i + 1])
    # Top chord
    for i in range(num_bays):
        edges.append([n + i, n + i + 1])
    # Verticals
    for i in range(n):
        edges.append([i, n + i])
    # Diagonals (alternating Pratt pattern)
    for i in range(num_bays):
        if i % 2 == 0:
            edges.append([i, n + i + 1])
        else:
            edges.append([i + 1, n + i])

    vertices = np.array(vertices, dtype=float)
    vertices -= vertices.mean(axis=0)
    return vertices, edges


def make_building_frame(stories=3, bays_x=2, bays_z=2, bay_size=2.0, story_height=1.5):
    """3D building frame. For 3 stories, 2x2 bays: 36 vertices, ~84 edges."""
    nx, nz = bays_x + 1, bays_z + 1
    ns = stories + 1
    vertices = []

    for s in range(ns):
        for z in range(nz):
            for x in range(nx):
                vertices.append([x * bay_size, s * story_height, z * bay_size])

    def idx(s, z, x):
        return s * (nz * nx) + z * nx + x

    edges = []
    # Beams at each floor
    for s in range(ns):
        for z in range(nz):
            for x in range(bays_x):
                edges.append([idx(s, z, x), idx(s, z, x + 1)])
        for x in range(nx):
            for z in range(bays_z):
                edges.append([idx(s, z, x), idx(s, z + 1, x)])
    # Columns
    for s in range(stories):
        for z in range(nz):
            for x in range(nx):
                edges.append([idx(s, z, x), idx(s + 1, z, x)])
    # Cross-bracing on exterior faces
    for s in range(stories):
        # z-normal faces (front and back walls)
        for z in [0, bays_z]:
            for x in range(bays_x):
                edges.append([idx(s, z, x), idx(s + 1, z, x + 1)])
        # x-normal faces (left and right walls)
        for x in [0, bays_x]:
            for z in range(bays_z):
                edges.append([idx(s, z, x), idx(s + 1, z + 1, x)])

    vertices = np.array(vertices, dtype=float)
    vertices -= vertices.mean(axis=0)
    return vertices, edges


def make_geodesic_dome(frequency=2, radius=3.0):
    """Geodesic dome via icosahedron subdivision. Freq 2: ~42 vertices, ~120 edges."""
    phi = (1 + np.sqrt(5)) / 2.0
    raw = np.array([
        [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
        [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
        [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
    ], dtype=float)
    raw = raw / np.linalg.norm(raw[0])

    faces = [
        (0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11),
        (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8),
        (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9),
        (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1),
    ]

    if frequency <= 1:
        verts = raw * radius
        edge_set = set()
        for f in faces:
            for a, b in [(f[0], f[1]), (f[1], f[2]), (f[2], f[0])]:
                edge_set.add((min(a, b), max(a, b)))
        return verts, [list(e) for e in edge_set]

    # Subdivide each face
    vert_map = {}
    vert_list = []

    def get_vertex(p):
        key = tuple(np.round(p, decimals=8))
        if key not in vert_map:
            vert_map[key] = len(vert_list)
            vert_list.append(p.copy())
        return vert_map[key]

    edge_set = set()
    n = frequency

    for f in faces:
        v0, v1, v2 = raw[f[0]], raw[f[1]], raw[f[2]]
        grid = {}
        for i in range(n + 1):
            for j in range(n + 1 - i):
                k = n - i - j
                p = (i * v0 + j * v1 + k * v2) / n
                p = p / np.linalg.norm(p) * radius
                grid[(i, j)] = get_vertex(p)

        for i in range(n + 1):
            for j in range(n + 1 - i):
                vi = grid[(i, j)]
                if j + 1 <= n - i:
                    vj = grid[(i, j + 1)]
                    edge_set.add((min(vi, vj), max(vi, vj)))
                if i + 1 <= n and j <= n - i - 1:
                    vk = grid[(i + 1, j)]
                    edge_set.add((min(vi, vk), max(vi, vk)))
                if i + 1 <= n and j - 1 >= 0:
                    vd = grid[(i + 1, j - 1)]
                    edge_set.add((min(vi, vd), max(vi, vd)))

    vertices = np.array(vert_list, dtype=float)
    edges = [list(e) for e in edge_set]
    return vertices, edges


GEOMETRY_GENERATORS = {
    "cube": make_cube,
    "bridge_truss": make_bridge_truss,
    "building_frame": make_building_frame,
    "geodesic_dome": make_geodesic_dome,
}

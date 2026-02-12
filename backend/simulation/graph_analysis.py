"""
Graph theory computations on structural geometry using NumPy/SciPy.
No external graph libraries — demonstrates algorithmic implementation.
"""
import numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components


def build_adjacency(num_vertices, edges):
    """Build a sparse adjacency matrix from an edge list."""
    if not edges:
        return csr_matrix((num_vertices, num_vertices))
    row = [e[0] for e in edges] + [e[1] for e in edges]
    col = [e[1] for e in edges] + [e[0] for e in edges]
    data = np.ones(len(row), dtype=float)
    return csr_matrix((data, (row, col)), shape=(num_vertices, num_vertices))


def degree_distribution(num_vertices, edges):
    """Compute per-vertex degree and distribution summary."""
    adj = build_adjacency(num_vertices, edges)
    degrees = np.array(adj.sum(axis=1)).flatten().astype(int)
    dist = {}
    for d in degrees:
        key = str(int(d))  # msgpack requires string keys
        dist[key] = dist.get(key, 0) + 1
    return {
        "per_vertex": degrees.tolist(),
        "distribution": dist,
        "mean_degree": round(float(np.mean(degrees)), 2) if len(degrees) > 0 else 0,
        "max_degree": int(np.max(degrees)) if len(degrees) > 0 else 0,
    }


def find_articulation_points(num_vertices, edges):
    """
    Find articulation points (cut vertices) using Tarjan's DFS algorithm.
    These are critical members whose removal disconnects the structure.
    """
    adj_list = [[] for _ in range(num_vertices)]
    for i, j in edges:
        adj_list[i].append(j)
        adj_list[j].append(i)

    visited = [False] * num_vertices
    disc = [0] * num_vertices
    low = [0] * num_vertices
    parent = [-1] * num_vertices
    ap = set()
    timer = [0]

    def dfs(u):
        children = 0
        visited[u] = True
        disc[u] = low[u] = timer[0]
        timer[0] += 1

        for v in adj_list[u]:
            if not visited[v]:
                children += 1
                parent[v] = u
                dfs(v)
                low[u] = min(low[u], low[v])
                if parent[u] == -1 and children > 1:
                    ap.add(u)
                if parent[u] != -1 and low[v] >= disc[u]:
                    ap.add(u)
            elif v != parent[u]:
                low[u] = min(low[u], disc[v])

    for i in range(num_vertices):
        if not visited[i]:
            dfs(i)

    return sorted(list(ap))


def compute_redundancy(num_vertices, edges):
    """
    Structural redundancy metrics:
    - Cycle rank (circuit rank): E - V + C
    - Bridge detection: edges whose removal increases component count
    """
    adj = build_adjacency(num_vertices, edges)
    n_components, _ = connected_components(adj, directed=False)

    E = len(edges)
    V = num_vertices
    cycle_rank = E - V + n_components
    redundancy_ratio = cycle_rank / E if E > 0 else 0

    # Find bridges
    bridges = []
    for idx, (i, j) in enumerate(edges):
        reduced_edges = edges[:idx] + edges[idx + 1:]
        if not reduced_edges:
            bridges.append([int(i), int(j)])
        else:
            reduced_adj = build_adjacency(num_vertices, reduced_edges)
            new_components, _ = connected_components(reduced_adj, directed=False)
            if new_components > n_components:
                bridges.append([int(i), int(j)])

    return {
        "num_components": int(n_components),
        "cycle_rank": int(cycle_rank),
        "redundancy_ratio": round(float(redundancy_ratio), 4),
        "num_bridges": len(bridges),
        "bridges": bridges,
        "is_connected": bool(n_components == 1),
    }


def full_graph_analysis(num_vertices, edges):
    """Run all graph analyses and return combined result."""
    return {
        "articulation_points": find_articulation_points(num_vertices, edges),
        "redundancy": compute_redundancy(num_vertices, edges),
        "degree": degree_distribution(num_vertices, edges),
    }

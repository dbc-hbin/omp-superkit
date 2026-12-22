# Motion and interaction capture

Static screenshots miss what moves. When motion or interaction is part of the applicable acceptance matrix, capture the relevant elements and animated regions as evidence:

- **Interaction states:** drive the real browser when available; otherwise record the unavailable interaction-capture capability and use source/state evidence without claiming pixel proof. Capture rest/mid/settled frames when motion or interaction fidelity is an explicit acceptance criterion.
- **Entrance and scroll motion:** capture scroll-triggered reveals and any load animation as a short frame sequence (start, mid, end), not one frame. A reveal that never fires, janks, or lands in the wrong place is a defect only the sequence exposes.
- **Reference clones:** when the reference site has its own motion, capture the reference's motion the same way and compare it to the actual — timing, easing feel, and end state.
- **Reduced-motion and interruption passes:** repeat the motion captures with `prefers-reduced-motion: reduce` emulated (the fallback must exist and keep fades, progress and gesture tracking), and once more while interrupting at the mid frame (press, hover-out or dismiss) - a snap, a queue or blocked input is a defect.

**Animation is never an excuse to skip or pass a region.** A high `diffRatio` from an in-flight animation means: compare the settled frame to the settled frame for pixel fidelity, and judge the motion itself against the reference's motion or, with no reference, against checklist section G.

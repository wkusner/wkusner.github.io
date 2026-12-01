---
title: Lipschitz continuity
atlas: discrepancy
section: results
order: 10
status: proved
refs: [HH25, TR-2026-2]
---
If $$d(x_i,y_i)\le\varepsilon$$ for all $$i$$, where $$d$$ is angular distance, then $$\lvert D(X)-D(Y)\rvert\le\varepsilon/2$$.

Conjectured by Heitsch and Henrion, who proved it near generic configurations [HH25].

<details markdown="1"><summary>Proof</summary>

Let $$C$$ be a closed cap of angular radius $$\theta$$ about $$w$$, and $$C^\varepsilon$$ the closed cap of radius $$\min(\theta+\varepsilon,\pi)$$ about $$w$$. If $$x_i\in C$$ then $$y_i\in C^\varepsilon$$, so $$\#(Y\cap C^\varepsilon)\ge\#(X\cap C)$$, while $$\sigma(C^\varepsilon)-\sigma(C)\le\frac12\bigl(\cos\theta-\cos\min(\theta+\varepsilon,\pi)\bigr)\le\frac\varepsilon2$$. Hence $$D(Y)\ge f_{C^\varepsilon}(Y)\ge f_C(X)-\frac\varepsilon2$$. Take the supremum over $$C$$, then exchange $$X$$ and $$Y$$.
</details>

# Embedding Walleye

What Walleye is and how the repository is laid out: the README. The contract: [design.md](design.md).

```html
<link rel="stylesheet" href="/walleye/lib/walleye.css">
<script src="/walleye/lib/walleye.js"></script>
<script src="/walleye/lib/generators.js"></script>  <!-- only for scenes with a slider -->
<div data-walleye data-src="/walleye/examples/scenes/tammes-12.json"></div>
```

A scene can also be written inline, in a child `script` element of type `application/json`. From JavaScript:

```js
const viewer = Walleye.mount(document.getElementById('stage'), '/walleye/examples/scenes/tammes-12.json', { mode: 'parallel' });
viewer.setMode('cross');
viewer.home();
```

The full interface is in [api.md](api.md), the scene format in [scene-format.md](scene-format.md).

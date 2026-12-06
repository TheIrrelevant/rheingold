---
type: notices
description: Third-party code notices for Touchbar Rheingold.
last-updated: 2026-12-06
last-model: example-engineer(claude-opus-5-5)
last-change: DetailsChips.swift listed (slice 1f.1)
---

# Third-party notices

## nokzon/touchbar-claude

Used in: `Sources/TouchbarPlatform/PrivateTouchBar.swift` (dlsym / class-method call shapes of the private DFRFoundation and NSTouchBar system modal API).

Also used in: `Sources/TouchbarUI/Mascots/Claude/` (the animated Claude mascot: model, poses, renderer, props and celebration, ported from upstream `Sources/Mascot.swift`; private declarations made internal, type names prefixed with `Claude`, the text drawing dropped).

Also used in: `Sources/TouchbarUI/Bar/DetailsChips.swift` (the long-press details view, ported from upstream `Sources/Details.swift` `DetailsRenderer`; drawn unflipped, fed by `HostDetails`, shared by every host).

```
MIT License

Copyright (c) 2026 Janelle Tan

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

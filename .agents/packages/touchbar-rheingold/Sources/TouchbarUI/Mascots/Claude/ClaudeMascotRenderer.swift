// ---metadata---
// @file Sources/TouchbarUI/Mascots/Claude/ClaudeMascotRenderer.swift
// @description Claude mascot renderer: draws one scene (mood + time) into a flipped rect; body, arms, legs and eyes.
// @layer frontend
// @depends CoreGraphics; ported from nokzon/touchbar-claude Sources/Mascot.swift
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: port of the upstream Claude mascot (the user 2026-12-05), private made internal, names prefixed
// license: MIT License, Copyright (c) 2026 Janelle Tan (nokzon/touchbar-claude); full text in THIRD-PARTY-NOTICES.md
// ---metadata---

import AppKit
import QuartzCore

// MARK: - ClaudeRenderer

enum ClaudeRenderer {
    /// Draws the scene into `bounds` of a flipped view.
    static func draw(_ c: CGContext, bounds: CGRect, scene: ClaudeScene, compact: Bool) {
        let s0 = bounds.height / ClaudeGeo.viewUnits
        let top = viewTop(scene)
        let s = bounds.height / (ClaudeGeo.ground + 3 - top)
        let keepCentre = ClaudeGeo.body.midX * (s0 - s)     // zooming keeps the mascot centred where it was
        let x0: CGFloat = (compact ? bounds.minX + 2 + 10 * s0 : bounds.minX + 8 + 22 * s0) + keepCentre

        // Text is drawn by BarView, not here (upstream drew it beside the mascot).

        c.saveGState()
        c.clip(to: bounds)
        c.translateBy(x: x0, y: bounds.minY - top * s)
        c.scaleBy(x: s, y: s)
        drawStage(c, scene, compact: compact)
        c.restoreGState()
    }

    static func drawStage(_ c: CGContext, _ sc: ClaudeScene, compact: Bool) {
        let t = sc.t
        switch sc.mood {
        case .idle:
            var p = idlePose(t)
            if compact { p.gx = 0 }
            drawMascot(c, p)

        case .waiting:
            let p = waitingPose(t)
            drawMascot(c, p)
            drawBubble(c, t)

        case .working:
            if !compact { drawWall(c, t) }
            drawMascot(c, workingPose(t), prop: drawHammer)
            drawSparks(c, t)

        case .done:
            drawConfetti(c, t)      // behind the mascot
            if t < celebrateDuration {
                drawStompSprite(c, Int(t / stompFrame) % 8)
            } else {
                let tf = t - celebrateDuration
                drawMascot(c, flagPose(tf), bodyProp: { c in drawFlag(c, tf) })
            }
        }
    }

    // MARK: Mascot

    static func applyArm(_ c: CGContext, _ a: ArmPose, pivot: CGPoint) {
        c.translateBy(x: a.dx, y: a.dy)
        c.translateBy(x: pivot.x, y: pivot.y)
        c.rotate(by: rad(a.rot))
        c.translateBy(x: -pivot.x, y: -pivot.y)
    }

    static func applyBody(_ c: CGContext, _ p: Pose) {
        c.translateBy(x: p.bodyDX, y: p.bodyDY)
        c.translateBy(x: ClaudeGeo.bodyPivot.x, y: ClaudeGeo.bodyPivot.y)
        c.rotate(by: rad(p.bodyRot))
        c.scaleBy(x: 1, y: p.bodySY)
        c.translateBy(x: -ClaudeGeo.bodyPivot.x, y: -ClaudeGeo.bodyPivot.y)
    }

    static func drawMascot(_ c: CGContext, _ p: Pose, prop: ((CGContext) -> Void)? = nil,
                           bodyProp: ((CGContext) -> Void)? = nil) {
        c.saveGState()
        c.translateBy(x: p.gx, y: p.gy)

        // Legs pivot at the feet and are clipped at the ground so stretching never pokes through.
        c.saveGState()
        c.clip(to: CGRect(x: -60, y: -80, width: 300, height: 80 + ClaudeGeo.ground))
        c.setFillColor(ClaudeInk.clay)
        for i in 0..<4 {
            c.saveGState()
            if p.legHipPivot {
                c.translateBy(x: ClaudeGeo.legX[i] + ClaudeGeo.legW / 2, y: ClaudeGeo.hip + p.bodyDY)
                c.rotate(by: rad(p.legRot[i]))
                let len = ClaudeGeo.ground - ClaudeGeo.hip - p.legLift[i]
                c.fill(CGRect(x: -ClaudeGeo.legW / 2, y: -6, width: ClaudeGeo.legW, height: len + 6))
                c.restoreGState()
                continue
            }
            c.translateBy(x: ClaudeGeo.legX[i] + ClaudeGeo.legW / 2, y: ClaudeGeo.ground)
            c.rotate(by: rad(p.legRot[i]))
            c.scaleBy(x: 1, y: p.legSY[i])
            let full = ClaudeGeo.ground - ClaudeGeo.hip + 6
            if p.legUpperDX != 0 {
                let foot: CGFloat = 9
                c.fill(CGRect(x: -ClaudeGeo.legW / 2, y: -foot, width: ClaudeGeo.legW, height: foot))
                c.fill(CGRect(x: -ClaudeGeo.legW / 2 + p.legUpperDX, y: -full, width: ClaudeGeo.legW, height: full - foot + 0.5))
            } else {
                c.fill(CGRect(x: -ClaudeGeo.legW / 2, y: -full, width: ClaudeGeo.legW, height: full - p.legLift[i]))
            }
            c.restoreGState()
        }
        c.restoreGState()

        c.saveGState()
        applyBody(c, p)
        c.setFillColor(ClaudeInk.clay)
        var arms = [(p.lArm, ClaudeGeo.lArm, ClaudeGeo.lPivot)]
        if !p.rArmHidden {
            var r = ClaudeGeo.rArm; r.size.width += p.rArmReach
            arms.append((p.rArm, r, ClaudeGeo.rPivot))
        }
        for (arm, rect, pivot) in arms {
            c.saveGState(); applyArm(c, arm, pivot: pivot); c.fill(rect); c.restoreGState()
        }
        c.fill(ClaudeGeo.body)
        drawEyes(c, p)
        bodyProp?(c)
        if let prop {
            c.saveGState(); applyArm(c, p.rArm, pivot: ClaudeGeo.rPivot); prop(c); c.restoreGState()
        }
        c.restoreGState()
        c.restoreGState()
    }

    static func drawEyes(_ c: CGContext, _ p: Pose) {
        c.setFillColor(ClaudeInk.eye)
        c.setStrokeColor(ClaudeInk.eye)
        for ex in ClaudeGeo.eyeX {
            let x = ex + p.eyeDX, y = ClaudeGeo.eyeY + p.eyeDY
            switch p.eyes {
            case .normal:
                let h = ClaudeGeo.eyeSize * p.blink
                c.fill(CGRect(x: x, y: y + (ClaudeGeo.eyeSize - h) / 2, width: ClaudeGeo.eyeSize, height: h))
            case .focused:
                c.fill(CGRect(x: x, y: y + 3, width: ClaudeGeo.eyeSize, height: 6))
            case .happy:
                // Pixel ^ made of 6-unit blocks: a bar with a block under each end.
                // Nudged slightly towards the middle of the face.
                // Centred 22 units either side of the middle of the face.
                let cx = (ex < ClaudeGeo.body.midX ? ClaudeGeo.body.midX - 24 : ClaudeGeo.body.midX + 24) + p.eyeDX
                let topGap: CGFloat = 8.5
                let hy = ClaudeGeo.body.minY + topGap + p.eyeDY
                c.fill(CGRect(x: cx - 6, y: hy, width: 12, height: 6))
                c.fill(CGRect(x: cx - 12, y: hy + 6, width: 6, height: 6))
                c.fill(CGRect(x: cx + 6, y: hy + 6, width: 6, height: 6))
            }
        }
    }

}

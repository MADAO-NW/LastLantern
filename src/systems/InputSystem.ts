import Phaser from 'phaser';

// 每局的键位：WASD 与方向键等效。场景 shutdown 时 Phaser 会移除这些 Key 与监听，重开时重新创建
export class InputSystem {
    private readonly keys: Record<'up' | 'down' | 'left' | 'right' | 'w' | 'a' | 's' | 'd', Phaser.Input.Keyboard.Key>;
    // 空格按下锁存：按下事件到达即记一次，直到本帧逻辑读取。
    // 不能用 JustDown：同一帧内先后到达的 keydown 与 keyup 会把 _justDown 清掉，快速轻点会丢失
    private spaceLatched = false;

    constructor(scene: Phaser.Scene) {
        const kb = scene.input.keyboard!;
        const K = Phaser.Input.Keyboard.KeyCodes;
        this.keys = {
            up: kb.addKey(K.UP), down: kb.addKey(K.DOWN), left: kb.addKey(K.LEFT), right: kb.addKey(K.RIGHT),
            w: kb.addKey(K.W), a: kb.addKey(K.A), s: kb.addKey(K.S), d: kb.addKey(K.D)
        };
        kb.on('keydown-SPACE', (event: KeyboardEvent) => {
            if (!event.repeat) this.spaceLatched = true;
        });
        // 阻止方向键与空格滚动页面
        kb.addCapture([K.UP, K.DOWN, K.LEFT, K.RIGHT, K.SPACE]);
    }

    /**
     * 当前方向输入（未归一化，各分量为 -1/0/1）。
     */
    direction(): { x: number; y: number } {
        const k = this.keys;
        const x = (k.right.isDown || k.d.isDown ? 1 : 0) - (k.left.isDown || k.a.isDown ? 1 : 0);
        const y = (k.down.isDown || k.s.isDown ? 1 : 0) - (k.up.isDown || k.w.isDown ? 1 : 0);
        return { x, y };
    }

    /**
     * 读取并清除空格锁存：每次按下只生效一次。
     */
    spacePressed(): boolean {
        const pressed = this.spaceLatched;
        this.spaceLatched = false;
        return pressed;
    }
}

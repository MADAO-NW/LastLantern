// 一局内计时器登记：所有局内 delayedCall 都通过这里创建，便于测试检查重开后没有泄漏
import type Phaser from 'phaser';

export class TimerRegistry {
    private readonly active = new Set<Phaser.Time.TimerEvent>();

    constructor(private readonly scene: Phaser.Scene) {}

    after(delayMs: number, callback: () => void): Phaser.Time.TimerEvent {
        const timer = this.scene.time.delayedCall(delayMs, () => {
            this.active.delete(timer);
            callback();
        });
        this.active.add(timer);
        return timer;
    }

    cancel(timer: Phaser.Time.TimerEvent | null | undefined): void {
        if (!timer) return;
        timer.remove(false);
        this.active.delete(timer);
    }

    count(): number {
        return this.active.size;
    }

    clear(): void {
        for (const timer of this.active) timer.remove(false);
        this.active.clear();
    }
}

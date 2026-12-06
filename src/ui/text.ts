import Phaser from 'phaser';
import { FONT_FAMILY, FONT_SIZE, COLORS } from '../config/display';

// 默认文字样式：统一使用点阵字体的整数倍字号
export function textStyle(overrides: Phaser.Types.GameObjects.Text.TextStyle = {}): Phaser.Types.GameObjects.Text.TextStyle {
    return {
        fontFamily: FONT_FAMILY,
        fontSize: `${FONT_SIZE}px`,
        color: COLORS.text,
        ...overrides
    };
}

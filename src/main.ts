import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH } from './config/display';
import { loadSettings } from './core/settings';
import { parseLaunchOptions } from './core/launchOptions';
import { onLocaleChange, setLocale, t } from './i18n';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { RunScene } from './scenes/RunScene';
import { HudScene } from './scenes/HudScene';
import { LevelUpScene } from './scenes/LevelUpScene';
import { ResultScene } from './scenes/ResultScene';
import { PauseScene } from './scenes/PauseScene';
import { initAudio } from './systems/AudioSystem';
import { safeLocalStorage } from './systems/settingsStore';
import { installTestHooks } from './debug/testHooks';

const options = parseLaunchOptions(window.location.search, __TEST_HOOKS__);
const settings = loadSettings(safeLocalStorage(), navigator.language);
setLocale(options.locale ?? settings.locale);
// 页面标题随语言切换（任何场景中切换都生效）
document.title = t('game.title');
document.documentElement.lang = options.locale ?? settings.locale;
onLocaleChange((locale) => {
    document.title = t('game.title');
    document.documentElement.lang = locale;
});

const game = new Phaser.Game({
    type: Phaser.WEBGL,
    parent: 'game',
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: COLORS.background,
    pixelArt: true,
    roundPixels: true,
    scale: {
        mode: Phaser.Scale.ScaleModes.NONE,
        zoom: Phaser.Scale.Zoom.MAX_ZOOM,
        autoCenter: Phaser.Scale.Center.CENTER_BOTH
    },
    physics: {
        default: 'arcade',
        arcade: { gravity: { x: 0, y: 0 }, fixedStep: true, fps: 60, debug: false }
    },
    // 全局捕获方向键与空格：游戏嵌在 itch.io 等页面的 iframe 中时，任何场景（含标题页）按下都不会滚动外层页面
    input: { keyboard: { capture: [32, 37, 38, 39, 40] } },
    scene: [BootScene, TitleScene, RunScene, HudScene, LevelUpScene, ResultScene, PauseScene]
});

game.registry.set('volume', settings.volume);
initAudio(game, settings.volume);
game.registry.set('options', options);
game.registry.set('skipTitle', options.skipTitle);

// 窗口尺寸变化时重新取能放下的最大整数倍，保证像素不被非整数缩放
window.addEventListener('resize', () => game.scale.setMaxZoom());

if (__TEST_HOOKS__) installTestHooks(game);

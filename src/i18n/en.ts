// 英文词条：作为全部词条 key 的类型来源
export const en = {
    'game.title': 'Last Lantern',
    'title.subtitle': 'The mine is dark. The lift returns in {minutes} minutes.',
    'title.start': 'Press Enter or click to descend',
    'title.controls': 'WASD / Arrows: move    Space: drop / pick up lantern    Esc: pause',
    'title.language': 'L: language — {language}',
    'language.name': 'English',

    'hud.time': '{time}',
    'hud.level': 'LV {level}',
    'hud.charge': 'Lantern',
    'hud.extract': 'The lift is up — reach the gate!',

    'hint.move': 'WASD / Arrow keys to move',
    'hint.place': 'Space: drop the lantern',
    'hint.pulses': 'It pulses {count} times — enemies are pushed back',
    'hint.retrieve': 'Walk back and press Space to pick it up',
    'hint.levelup': 'Pick one upgrade for this run',
    'hint.extract': 'The bell rang. Get to the lift gate at the top!',
    'hint.noCharge': 'Still charging…',

    'levelup.title': 'Level up — choose one',
    'levelup.footer': '1 / 2 / 3 or ←/→ + Enter',
    'levelup.rank': 'Rank {rank}/{max}',

    'upgrade.pierce.name': 'Piercing Sparks',
    'upgrade.pierce.desc': 'Sparks pass through +1 enemy',
    'upgrade.fireRate.name': 'Quick Spark',
    'upgrade.fireRate.desc': 'Fire 15% faster',
    'upgrade.lightRadius.name': 'Wider Glow',
    'upgrade.lightRadius.desc': 'Pulse radius +12%',
    'upgrade.knockback.name': 'Heavy Pulse',
    'upgrade.knockback.desc': 'Pulse push +25% and damage +1',
    'upgrade.recharge.name': 'Fast Recharge',
    'upgrade.recharge.desc': 'Recharge 20% faster',
    'upgrade.magnet.name': 'Long Reach',
    'upgrade.magnet.desc': 'Pickup radius +30%',

    'pause.title': 'Paused',
    'pause.resume': 'Resume',
    'pause.volume': 'Volume: {volume}',
    'pause.language': 'Language: {language}',
    'pause.restart': 'Restart run',
    'pause.quit': 'Back to title',
    'pause.footer': '↑/↓ select   ←/→ change   Enter confirm   Esc resume',

    'result.won': 'Extracted',
    'result.lost': 'The light went out',
    'result.time': 'Time survived: {time}',
    'result.level': 'Level reached: {level}',
    'result.kills': 'Enemies defeated: {kills}',
    'result.lantern': 'Lantern drops: {placed}   Pick-ups: {retrieved}',
    'result.pulseKills': 'Pulse kills: {kills}',
    'result.retry': 'R: play again',
    'result.quit': 'Esc: back to title',

    'boot.loading': 'Loading…',
    'boot.error': 'Failed to load assets. Please refresh the page.'
} as const;

export type MessageKey = keyof typeof en;

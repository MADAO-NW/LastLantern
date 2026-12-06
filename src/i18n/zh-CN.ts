import type { MessageKey } from './en';

// 简体中文词条：key 必须与英文完全一致（缺失或多余都会导致类型错误）
export const zhCN: Record<MessageKey, string> = {
    'game.title': '矿灯未熄',
    'title.subtitle': '矿井断电。升降梯还要 {minutes} 分钟才能回来。',
    'title.start': '按回车或点击，下到矿井',
    'title.controls': 'WASD / 方向键：移动    空格：放下 / 取回矿灯    Esc：暂停',
    'title.language': 'L：切换语言 — {language}',
    'language.name': '简体中文',

    'hud.time': '{time}',
    'hud.level': '等级 {level}',
    'hud.charge': '矿灯',
    'hud.extract': '升降梯已就位——快到梯门去！',

    'hint.move': 'WASD / 方向键移动',
    'hint.place': '空格：把矿灯放下',
    'hint.pulses': '矿灯会发出 {count} 圈冲击波，推开怪物',
    'hint.retrieve': '走回去按空格把灯取回',
    'hint.levelup': '为本局选择一项强化',
    'hint.extract': '铃响了！去上方的升降梯门口！',
    'hint.noCharge': '矿灯还在充电……',

    'levelup.title': '升级——选择一项',
    'levelup.footer': '1 / 2 / 3 或 ←/→ + 回车',
    'levelup.rank': '等级 {rank}/{max}',

    'upgrade.pierce.name': '火星穿透',
    'upgrade.pierce.desc': '火星多穿透 1 个敌人',
    'upgrade.fireRate.name': '急速火星',
    'upgrade.fireRate.desc': '射击速度提升 15%',
    'upgrade.lightRadius.name': '灯圈扩大',
    'upgrade.lightRadius.desc': '冲击波半径 +12%',
    'upgrade.knockback.name': '冲击增强',
    'upgrade.knockback.desc': '击退 +25%，冲击伤害 +1',
    'upgrade.recharge.name': '快速充电',
    'upgrade.recharge.desc': '充电速度提升 20%',
    'upgrade.magnet.name': '拾取扩大',
    'upgrade.magnet.desc': '拾取范围 +30%',

    'pause.title': '暂停',
    'pause.resume': '继续',
    'pause.volume': '音量：{volume}',
    'pause.language': '语言：{language}',
    'pause.restart': '重开本局',
    'pause.quit': '返回标题',
    'pause.footer': '↑/↓ 选择   ←/→ 调整   回车 确认   Esc 继续',

    'result.won': '成功撤离',
    'result.lost': '矿灯熄灭',
    'result.time': '存活时间：{time}',
    'result.level': '达到等级：{level}',
    'result.kills': '击败敌人：{kills}',
    'result.lantern': '放灯次数：{placed}   取回次数：{retrieved}',
    'result.pulseKills': '冲击波击杀：{kills}',
    'result.retry': 'R：再来一局',
    'result.quit': 'Esc：返回标题',

    'boot.loading': '加载中……',
    'boot.error': '资源加载失败，请刷新页面。'
};

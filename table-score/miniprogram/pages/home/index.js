const account = require('../../utils/account');
const rooms = require('../../utils/rooms');
const {roomModes} = require('../../utils/rules/room-modes');
const {open} = require('../../utils/ui');

function item(mode, title, note, page, color) {
  return {mode, title, note, page, color};
}
const scores = [
  item('mahjong','麻将','按局结算','setup','#d4f5e2'),
  item('skull','骷髅王','九轮记分','setup','#efe1ff'),
  item('custom','通用积分','自定分项','setup','#d6efff')
];
const tools = [
  item('brass','伯明翰','四色计分排序','setup','#ffebcf'),
  item('seasons','四季物语','四色水晶池','seasons','#e1e5ff'),
  item('draw','抽取先手','随机抽一位','first','#ffdfeb'),
  item('sgs','三国杀身份','5–10 人','room','#ffe6d2'),
  item('roles','自定义身份','自由分配角色','room','#d9f5ee')
];
const party = [
  item('killer','笨蛋杀手','5–10 人','room','#e9e3ff'),
  item('dice','大话骰','单人或联机','room','#ffe0e4')
];
const arcade = [
  item('snake','贪吃蛇','收集糖果','arcade','#fff0c2'),
  item('merge','软糖 2048','合并数字','arcade','#ffe2ea'),
  item('drops','软糖方块','拼行消除','arcade','#d5f6ed')
];

Page({
  data:{scores, tools, party, arcade, paused:false, roomCode:'', roomTitle:'', top:26, bar:44, capsule:100},
  onLoad() {
    const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
    const rect = wx.getMenuButtonBoundingClientRect();
    const top = info.statusBarHeight || 0;
    const capsule = rect && rect.left && info.windowWidth ? info.windowWidth - rect.left : 100;
    this.setData({top, capsule, bar: rect && rect.height ? Math.max(44, (rect.top - top)*2 + rect.height) : 44});
  },
  onShow() {
    this.stopWatching();
    this.unsubscribe = rooms.subscribe(room => {
      const roomCode = room ? room.code : '';
      const roomTitle = room && roomModes[room.mode] ? roomModes[room.mode].title : '联机房间';
      if (roomCode !== this.data.roomCode || roomTitle !== this.data.roomTitle) {
        this.setData({roomCode, roomTitle});
      }
    });
    const best = arcade.map(card => {
      let value = 0;
      try { value = Number(wx.getStorageSync(account.key('tongzhuo.' + card.mode + '.best.v1'))) || 0; } catch (_) {}
      return {...card, note:value > 0 ? '最高 ' + value : card.note};
    });
    this.setData({arcade:best,paused:false});
  },
  stopWatching() {
    if (this.unsubscribe) this.unsubscribe();
    this.unsubscribe = null;
  },
  onHide() { this.stopWatching(); this.setData({paused:true}); },
  onUnload() { this.stopWatching(); },
  select(e) {
    const {page, mode} = e.currentTarget.dataset;
    open('/pages/' + page + '/index?mode=' + mode);
  },
  room(e) {
    const action = e.currentTarget.dataset.action;
    open('/pages/room/index' + (action ? '?action=' + action : ''));
  },
  scan() { rooms.scan(); },
  onShareAppMessage() { return {title:'同桌派对 · 一起开局吧', path:'/pages/home/index'}; }
});

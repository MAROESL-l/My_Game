const book = require('../../utils/book');
const {toast, backHome} = require('../../utils/ui');
const beats = [0,100,178,245,312,378,450,526,613,710,823,969,1160,1390,1680];

function pickIndex(count) {
  // 除去取余产生的偏差。旧版基础库仍可用本地随机抽取先手。
  if (!wx.getRandomValues) return Promise.resolve(Math.floor(Math.random()*count));
  return new Promise((resolve,reject) => {
    const sample = () => wx.getRandomValues({
      length:4,
      success({randomValues}) {
        const n = new Uint32Array(randomValues)[0];
        if (n == null) return reject(Error());
        if (n < Math.floor(4294967296/count)*count) resolve(n%count);
        else sample();
      },
      fail:reject
    });
    sample();
  });
}
Page({
  data:{
    quick:[2,3,4,5,6,7,8,9,10], count:4, custom:'', players:[], locked:false,
    winner:'', active:-1, drawing:false, error:'', inspected:''
  },
  onLoad({id}) {
    this.db = book.getData();
    this.game = id && book.getGame(id);
    if (id && !this.game) return backHome();
    if (this.game) {
      this.setData({locked:true});
      this.setSeats(this.game.players, (this.game.firstPlayer || {}).winner);
      return;
    }
    const previous = this.db.firstPlayer;
    const count = previous.count || 4;
    this.setData({count, custom:count>10?String(count):'', last: previous.winner || ''});
  },
  choose(e) {
    const count = Number(e.currentTarget.dataset.n || this.data.custom);
    if (!Number.isInteger(count) || count < 2 || count > 100) {
      return this.setData({error:'请输入 2 到 100 之间的整数。'});
    }
    const players = Array.from({length:count}, (_,i) => '玩家' + (i+1));
    this.db.firstPlayer = {count, players, winner:''};
    book.persist();
    this.setSeats(players,'');
  },
  enter(e) { this.setData({custom:e.detail.value, error:''}); },
  setSeats(players, winner) {
    const count = players.length;
    const columns = count<=4?2:count<=9?3:count<=16?4:count<=25?5:count<=36?6:count<=64?8:10;
    this.setData({players, winner:winner || '', active:players.indexOf(winner), count, columns,
      inspected:'', error:'', drawing:false, custom:count>10?String(count):''});
  },
  reset() {
    this.stop();
    this.setData({players:[],last:this.db.firstPlayer.winner});
  },
  resume() { this.setSeats(this.db.firstPlayer.players, this.db.firstPlayer.winner); },
  inspect(e) {
    if (this.data.drawing) return;
    this.setData({inspected:this.data.players[e.currentTarget.dataset.i]});
  },
  async draw() {
    if (this.data.drawing || !this.data.players.length) return;
    const token = {};
    this.token = token;
    const {players,count} = this.data;
    this.setData({drawing:true, winner:'', inspected:'',active:-1});
    let result;
    try {
      result = await pickIndex(count);
    } catch (_) {
      if (this.token !== token) return;
      this.stop();
      return toast('抽取失败，请重试');
    }
    if (this.token !== token) return;
    const winner = players[result];
    if (this.game) {
      this.game.firstPlayer = {winner};
      book.saveGame(this.game);
    } else {
      this.db.firstPlayer.winner = winner;
      book.persist();
    }
    const tick = i => {
      if (token !== this.token) return;
      const left = beats.length - 1 - i;
      this.setData({active:((result-left)%count+count)%count});
      if (left === 0) return this.setData({drawing:false, winner});
      this.timer = setTimeout(() => tick(i+1), beats[i+1]-beats[i]);
    };
    tick(0);
  },
  stop() {
    this.token = null;
    clearTimeout(this.timer);
    const record = this.game ? this.game.firstPlayer : this.db.firstPlayer;
    const winner = (record && record.winner) || '';
    this.setData({drawing:false, winner,active:this.data.players.indexOf(winner)});
  },
  onHide() { if (this.data.drawing) this.stop(); },
  onUnload() { this.token = null; clearTimeout(this.timer); }
});

const book = require('../../utils/book');
const rooms = require('../../utils/rooms');
const {clean, seatNames} = require('../../utils/rules/seats');
const {toast, open, openGame, backHome} = require('../../utils/ui');
const modes = {custom:'通用积分', skull:'骷髅王', mahjong:'麻将', brass:'伯明翰'};

function unique(list) {
  return new Set(list).size === list.length;
}
Page({
  data:{mode:'', draft:null, error:'', waiting:true, room:'', playerOptions:[], templates:[]},
  onLoad(options) {
    const mode = options.mode;
    if (!Object.prototype.hasOwnProperty.call(modes,mode)) return backHome();
    this.mode = mode;
    this.code = options.room || '';
    this.db = book.getData();
    wx.setNavigationBarTitle({title:modes[mode] + '开局'});
    this.setData({mode, room:this.code, title:modes[mode]});
    if (mode === 'mahjong' || mode === 'brass') {
      this.auto = true;
      return this.startFixed();
    }
    this.minimum = mode === 'skull' ? 2 : 1;
    const draft = this.db.setupDrafts[mode] || {title:'', items:['得分'], players:['',''], templateId:'', skullScoring:''};
    this.draft = draft;
    this.setData({waiting:false});
  },
  onShow() {
    if (this.draft) this.update(false);
  },
  validRoom() {
    if (!this.code) return true;
    const room = rooms.getRoom();
    if (room && room.host && !room.mode && room.code === this.code && !room.gameId) return true;
    this.setData({error:'房间状态已更改，请返回房间重新开局。'});
    return false;
  },
  startFixed() {
    const mode = this.mode;
    if (mode === 'brass' && !this.code) {
      const room = rooms.getRoom();
      const earlier = book.sortedGames().find(g => g.mode === 'brass' && (!room || room.gameId !== g.id));
      if (earlier) return openGame(earlier.id, true);
    }
    this.create({mode, title:modes[mode], players:mode === 'brass' ? book.brassPlayers : ['东','南','西','北']});
  },
  update(write = true) {
    const d = this.draft;
    const names = clean(d.players);
    if (write) {
      this.db.setupDrafts[this.mode] = d;
      book.persist();
    }
    this.setData({
      draft:d, minimum:this.minimum, error:'', suggested:seatNames(d.players),
      playerOptions:this.db.favorites.map(name => ({name, selected:names.includes(name)})),
      templates:['自定义游戏', ...this.db.templates.map(t => t.title)],
      selected:this.db.templates.findIndex(t => t.id === d.templateId) + 1,
      existing:this.db.templates.some(t => t.title === d.title.trim())
    });
  },
  edit(e) {
    const {field,i} = e.currentTarget.dataset;
    if (field === 'title') this.draft.title = e.detail.value;
    else this.draft[field][i] = e.detail.value;
    this.update();
  },
  resize(e) {
    const {field,i} = e.currentTarget.dataset;
    const list = this.draft[field];
    if (i == null) list.push('');
    else if (list.length > (field === 'players' ? this.minimum : 1)) list.splice(Number(i),1);
    this.update();
  },
  choose(e) {
    this.draft.skullScoring = e.currentTarget.dataset.type;
    this.update();
  },
  favorite(e) {
    const players = this.draft.players;
    const name = e.currentTarget.dataset.name;
    const idx = players.findIndex(n => n.trim() === name);
    const empty = players.findIndex(n => !n.trim());
    if (idx >= 0) players[idx] = '';
    else if (empty >= 0) players[empty] = name;
    else players.push(name);
    this.update();
  },
  manage() { open('/pages/players/index'); },
  template(e) {
    const t = this.db.templates[Number(e.detail.value)-1];
    Object.assign(this.draft, t ? {templateId:t.id, title:t.title, items:t.items.slice()}
      : {templateId:'', title:'', items:['得分']});
    this.update();
  },
  validTemplate() {
    const items = clean(this.draft.items);
    if (!this.draft.title.trim()) this.setData({error:'请填写游戏名称。'});
    else if (!items.length) this.setData({error:'至少需要一个计分项。'});
    else if (!unique(items)) this.setData({error:'计分项名称不能重复。'});
    else return true;
    return false;
  },
  saveTemplate() {
    if (!this.validTemplate()) return toast(this.data.error);
    const title = this.draft.title.trim();
    let t = this.db.templates.find(t => t.title === title);
    const updating = !!t;
    if (!t) {
      t = {id:book.makeId(),title};
      this.db.templates.push(t);
    }
    t.items = clean(this.draft.items);
    this.draft.templateId = t.id;
    this.update(false);
    this.db.setupDrafts[this.mode] = this.draft;
    if (book.persist()) toast(updating ? '模板已更新' : '模板已保存');
  },
  start() {
    const d = this.draft;
    const skull = this.mode === 'skull';
    if (!skull && !this.validTemplate()) return toast(this.data.error);
    const solo = skull && d.skullScoring === 'solo';
    const players = solo ? ['我'] : seatNames(d.players);
    if (!unique(players)) return this.setData({error:'本局有重名玩家，请使用不同称呼。'});
    const options = {
      mode:this.mode, title:skull ? modes.skull : d.title.trim(),
      players, items:skull ? [] : clean(d.items), skullScoring:d.skullScoring
    };
    this.create(options, solo ? [] : clean(d.players));
  },
  create(options, names = []) {
    if (this.opening || !this.validRoom()) return;
    this.opening = true;
    const game = book.createGame(options);
    if (!game) {
      this.opening = false;
      return this.setData({error:'保存失败，请返回后重试。'});
    }
    if (!this.auto) {
      for (const name of names) if (!this.db.favorites.includes(name)) this.db.favorites.push(name);
      delete this.db.setupDrafts[this.mode];
      book.persist();
    }
    if (this.code) {
      try {
        if (!rooms.attach(game.id)) throw Error();
      } catch (_) {
        return wx.showModal({title:'房间连接失败', content:'对局已保存到本机，将继续单机记分。', showCancel:false, success:() => openGame(game.id,true)});
      }
    }
    openGame(game.id,true);
  },
  home:backHome
});

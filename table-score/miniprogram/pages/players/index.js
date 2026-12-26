const book = require('../../utils/book');
const {toast} = require('../../utils/ui');

Page({
  data:{name:'', entries:[], error:'', removed:null},
  onShow() {
    this.players = book.getData().favorites;
    this.render();
  },
  edit(e) { this.setData({name:e.detail.value, error:''}); },
  render() {
    this.setData({
      entries:this.players.map(name => ({name, initial:Array.from(name)[0]})), error:''
    });
  },
  add() {
    const name = this.data.name.trim();
    if (!name) return this.setData({error:'请先输入玩家姓名。'});
    if (this.players.includes(name)) return this.setData({error:'这位玩家已经在名单中。'});
    this.players.push(name);
    if (book.persist()) toast('已添加常用玩家');
    this.setData({name:'', removed:null});
    this.render();
  },
  remove(e) {
    const index = Number(e.currentTarget.dataset.i);
    const name = this.players.splice(index,1)[0];
    this.setData({removed:{index,name}});
    book.persist();
    this.render();
  },
  undo() {
    if (!this.data.removed) return;
    const {name, index} = this.data.removed;
    this.players.splice(index,0,name);
    this.setData({removed:null});
    book.persist();
    this.render();
  }
});

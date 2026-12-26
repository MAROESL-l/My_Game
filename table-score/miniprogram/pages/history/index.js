const book = require('../../utils/book');
const {openGame, backHome} = require('../../utils/ui');
Page({
  data:{filter:'all', keyword:'', records:[], total:0, filters:[], more:false},
  onShow() {
    this.games = book.sortedGames();
    const total = this.games.length;
    const done = this.games.filter(g => g.status === 'finished').length;
    this.setData({total, filters:[
      {id:'all',name:'全部',count:total},
      {id:'active',name:'进行中',count:total-done},
      {id:'finished',name:'已结束',count:done}
    ]});
    this.refresh(this.limit);
  },
  refresh(limit = 30) {
    this.limit = limit;
    const {filter,keyword} = this.data;
    const text = keyword.trim().toLowerCase();
    const list = this.games.filter(g => (filter === 'all' || g.status === filter) &&
      [g.title, ...g.players].some(v => v.toLowerCase().includes(text)));
    this.setData({records:list.slice(0,limit).map(book.summarize), more:list.length > limit});
  },
  onReachBottom() { if (this.data.more) this.refresh(this.limit+30); },
  search(e) { this.setData({keyword:e.detail.value}); this.refresh(); },
  clear() { this.setData({keyword:''}); this.refresh(); },
  select(e) { this.setData({filter:e.currentTarget.dataset.id}); this.refresh(); },
  resume(e) { openGame(e.currentTarget.dataset.id); },
  home:backHome
});

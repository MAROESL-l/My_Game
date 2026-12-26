const account = require('../../utils/account');
const profile = require('../../utils/profile');
const book = require('../../utils/book');
const {open,openGame,backHome} = require('../../utils/ui');

Page({
  data:{person:null,playerCount:0,total:0,recent:[],busy:false,error:'',paused:false},
  onShow() {
    const games = book.sortedGames();
    this.setData({
      person:profile.read(), playerCount:book.getData().favorites.length, total:games.length,
      recent:games.slice(0,3).map(book.summarize), error:'', paused:false
    });
  },
  onHide() { this.setData({paused:true}); },
  async login() {
    if (this.data.busy || account.user()) return;
    this.setData({busy:true,error:''});
    try { await account.login(); }
    catch (error) { this.setData({error:error.message}); }
    finally { if (!account.user()) this.setData({busy:false}); }
  },
  edit() {
    if (account.user()) open('/pages/profile/index');
  },
  players() { open('/pages/players/index'); },
  history() { open('/pages/history/index'); },
  resume(e) { openGame(e.currentTarget.dataset.id); },
  home:backHome
});

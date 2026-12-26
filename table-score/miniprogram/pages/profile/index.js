const account = require('../../utils/account');
const profile = require('../../utils/profile');
const book = require('../../utils/book');
const {toast} = require('../../utils/ui');

Page({
  data:{person:null,error:'',busy:false},
  onLoad() {
    const person = profile.read();
    if (!person.loggedIn) return wx.switchTab({url:'/pages/mine/index'});
    this.owner = account.user().id;
    this.setData({person});
  },
  chooseAvatar(e) {
    if (!e.detail.avatarUrl) return;
    this.avatar = e.detail.avatarUrl;
    this.setData({'person.avatar':this.avatar,error:''});
  },
  save(e) {
    if (this.data.busy || !this.isOwner()) return;
    try {
      profile.save(e.detail.value.nickname,this.avatar);
      wx.navigateBack({success:()=>toast('个人信息已保存')});
    } catch (err) { this.setData({error:err.message}); }
  },
  isOwner() {
    const current = account.user();
    return current && current.id === this.owner;
  },
  importGuest() {
    if (this.data.busy) return;
    wx.showModal({
      title:'导入本机游客记录？',
      content:'把本机游客的常用玩家和历史对局复制到当前账号。重复的对局会跳过，游客记录也会保留。',
      confirmText:'导入',
      success:res => {
        if (!res.confirm || !this.isOwner()) return;
        let result;
        try { result = book.importGuest(); }
        catch (_) { return toast('导入失败，请检查本机存储后重试'); }
        if (!result) return;
        const {players,games} = result;
        wx.showModal({title:'导入完成',showCancel:false,
          content:players || games ? '新增 ' + players + ' 位常用玩家和 ' + games + ' 场对局。' : '没有新的游客记录。'});
      }
    });
  },
  logout() {
    if (this.data.busy) return;
    wx.showModal({
      title:'退出微信登录？',confirmText:'退出登录',confirmColor:'#b12c52',
      content:'退出后将切换为本机游客。当前账号的资料和对局仍保留在这台设备上。',
      success:async res => {
        if (!res.confirm || !this.isOwner()) return;
        this.setData({busy:true});
        try { await account.logout(); }
        catch (err) { this.setData({busy:false,error:err.message}); }
      }
    });
  }
});

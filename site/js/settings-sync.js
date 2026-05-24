/**
 * 自动从 /api/settings 同步联系方式到静态页面。
 * 用法：在带 data-bind="phone" / data-bind="address_line1" 等属性的元素上使用。
 * 此外会替换 <a href="tel:..."> 与硬编码 13067298689 / 校区地址 占位文本。
 */
(function () {
  if (!window.fetch) return;
  fetch('/api/settings').then(r => r.ok ? r.json() : null).then(s => {
    if (!s) return;
    // 1) data-bind 显式绑定
    document.querySelectorAll('[data-bind]').forEach(el => {
      const k = el.dataset.bind;
      if (s[k] != null) el.textContent = s[k];
    });
    // 2) tel: 链接全部指向新电话
    if (s.phone) {
      document.querySelectorAll('a[href^="tel:"]').forEach(a => {
        a.setAttribute('href', 'tel:' + s.phone);
        // 如果文本就是电话，则更新
        if (/^1\d{10}$/.test((a.textContent || '').trim())) a.textContent = s.phone;
      });
    }
    // 微信二维码 · 同步右侧悬浮 + 联系页二维码
    if (s.wechat_qr) {
      document.querySelectorAll('.side-consult .qr img, .qr-img').forEach(img => {
        img.setAttribute('src', s.wechat_qr);
      });
    }
    if (s.wechat_id) {
      document.querySelectorAll('.qr-id b').forEach(el => { el.textContent = s.wechat_id; });
    }
    // Hero 视频 / 封面：仅首页 zoom-stage 存在时生效
    const zm = document.querySelector('.zoom-media');
    if (zm) {
      const poster = s.hero_poster || '';
      if (poster) {
        // 覆盖默认背景图（注意保持上层暗色叠加保证文字可读）
        zm.style.backgroundImage = `linear-gradient(135deg,rgba(20,15,8,.55),rgba(20,15,8,.55)),url('${poster}')`;
      }
      if (s.hero_video) {
        // 已存在视频则不重复插入
        if (!zm.querySelector('video.hero-video')) {
          const v = document.createElement('video');
          v.className = 'hero-video';
          v.src = s.hero_video;
          v.autoplay = true;
          v.loop = true;
          v.muted = true;
          v.playsInline = true;
          v.setAttribute('playsinline', '');
          v.setAttribute('webkit-playsinline', '');
          if (poster) v.poster = poster;
          v.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0;';
          // 视频覆盖背景：去掉模糊渐变让视频清晰
          zm.style.background = '#000';
          zm.style.position = 'relative';
          zm.insertBefore(v, zm.firstChild);
          // 保证文字浮于视频之上
          const txt = zm.querySelector('.zoom-text');
          if (txt) { txt.style.position = 'relative'; txt.style.zIndex = '2'; txt.style.textShadow = '0 4px 30px rgba(0,0,0,.6)'; }
          // 在视频上叠加一层轻微暗色，便于文字可读
          if (!zm.querySelector('.hero-video-shade')) {
            const shade = document.createElement('div');
            shade.className = 'hero-video-shade';
            shade.style.cssText = 'position:absolute;inset:0;background:linear-gradient(135deg,rgba(0,0,0,.35),rgba(0,0,0,.15));z-index:1;pointer-events:none;';
            zm.appendChild(shade);
          }
          // 兼容部分浏览器需要用户交互后才能 autoplay：尝试主动 play
          v.play().catch(()=>{});
        }
      }
    }
    // 3) 硬编码占位（仅替换 footer 联系方式区与 cta-band 中的电话）
    const oldPhone = '13067298689';
    if (s.phone && s.phone !== oldPhone) {
      document.querySelectorAll('footer .tel-big, footer span, .topbar .tel, .cta-band .tel-big').forEach(el => {
        if (el.children.length === 0 && el.textContent.includes(oldPhone)) {
          el.textContent = el.textContent.replace(oldPhone, s.phone);
        }
      });
    }
  }).catch(()=>{});
})();

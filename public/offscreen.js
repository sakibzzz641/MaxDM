let ticks=0; setInterval(()=>{ticks++; try{chrome.runtime.sendMessage({type:'OFFSCREEN_TICK',ticks});}catch(e){} },1000);

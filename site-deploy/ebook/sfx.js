/* 종이 넘김 효과음 (브라우저에서 합성, 작은 볼륨). 상단 '효과음' 버튼으로 켜고 끕니다. */
(function(){var on=true,ac;
window.__pageSfx=function(){if(!on)return;try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();
var sr=ac.sampleRate,d=.7,n=sr*d|0,b=ac.createBuffer(1,n,sr),c=b.getChannelData(0),l=0,m=0;
for(var i=0;i<n;i++){var x=i/n;l+=((Math.random()*2-1)-l)*.55;m+=((Math.random()*2-1)-m)*.02;
c[i]=(l*(.55+.45*Math.random())+m*3)*Math.pow(Math.sin(Math.PI*Math.pow(x,.7)),1.6)*(.25+.75*Math.sin(Math.PI*x))}
var s=ac.createBufferSource(),bp=ac.createBiquadFilter(),hp=ac.createBiquadFilter(),g=ac.createGain(),t=ac.currentTime;
s.buffer=b;bp.type='bandpass';bp.Q.value=.6;bp.frequency.setValueAtTime(1100,t);bp.frequency.linearRampToValueAtTime(3600,t+d*.4);bp.frequency.linearRampToValueAtTime(2000,t+d);
hp.type='highpass';hp.frequency.value=450;g.gain.value=.22;s.connect(bp).connect(hp).connect(g).connect(ac.destination);s.start(t)}catch(e){}};
document.addEventListener('DOMContentLoaded',function(){var bt=document.getElementById('btn-sfx');if(bt)bt.onclick=function(){on=!on;bt.setAttribute('aria-pressed',on);bt.textContent=on?'효과음':'효과음 끔'}})})();

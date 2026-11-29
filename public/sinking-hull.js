// Only the artwork sinks. The simulation retires collision and hands occupants
// back to swimming immediately; the replicated recovery clock also works for late joiners.
// The hull lurches and rocks as it floods, settles by the stern, then the bow
// rears up and slides under. The drop never reverses.
export function sinkingHull(boat,depth,seconds=6){
  if(!boat?.wrecked)return {drop:0,list:0,trim:0};
  const t=Math.min(1,Math.max(0,1-(boat.recoverySeconds??seconds)/seconds));
  const settle=t*t*(3-2*t),flood=Math.min(1,t/.84),roll=flood*flood*(3-2*flood);
  const rock=t<.4?Math.sin(t*31)*.07*(1-t/.4):0;
  return {drop:depth*(.12*t+.88*settle),list:-.32*roll+rock,trim:.46*Math.pow(roll,1.4)+.4*rock};
}

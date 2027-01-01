/** Runs the wind off the main thread, so working out the next one never holds up a frame. */
importScripts("weather.js");
let air;
onmessage = ({ data }) => {
  if (data.state) { air = new Weather(data.state); return; }
  const wind = data.wind; air.step(data.dt, wind); postMessage(wind, [wind.buffer]);
};

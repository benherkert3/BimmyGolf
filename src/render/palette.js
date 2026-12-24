// Ground colours by landscape type (sRGB), and light by time of day.
export const GROUND = {
  parkland: { rough: '#4f7030', deep: '#4b6228', fair: '#6b9140', green: '#7ba853', tee: '#6e9644', sand: '#e6dabb', waste: '#cdbb90', wood: '#574c30', far: '#4f732f' },
  northeast:{ rough: '#527233', deep: '#736f38', fair: '#66903f', green: '#76a350', tee: '#6b9543', sand: '#e2d3ab', waste: '#bfae7e', wood: '#48472a', far: '#4a6d2f' },
  coastal:  { rough: '#647d3c', deep: '#74803c', fair: '#6f9446', green: '#7da955', tee: '#709446', sand: '#ebe2cb', waste: '#d1c096', wood: '#5a5836', far: '#66803e' },
  florida:  { rough: '#4c7431', deep: '#577a2e', fair: '#61923f', green: '#70a551', tee: '#649542', sand: '#ede4cd', waste: '#d6c599', wood: '#5b5131', far: '#4a742f' },
  pines:    { rough: '#4c7534', deep: '#846d3e', fair: '#5a8f3c', green: '#69a24c', tee: '#5d923f', sand: '#f4eee0', waste: '#d0b683', wood: '#86694a', far: '#477231' },
  redwood:  { rough: '#567537', deep: '#746e38', fair: '#689342', green: '#76a652', tee: '#6b9643', sand: '#e8debf', waste: '#c3ae7d', wood: '#53472c', far: '#4f7033' },
  fescue:   { rough: '#7f8347', deep: '#b09a56', fair: '#6f9645', green: '#7ba855', tee: '#709547', sand: '#e6d9b4', waste: '#c9b783', wood: '#5a5530', far: '#7d8045' },
  dunes:    { rough: '#75803f', deep: '#a5965a', fair: '#6b9446', green: '#79a656', tee: '#6d9447', sand: '#eee4cb', waste: '#dccba0', wood: '#5f5a38', far: '#76803f' },
  desert:   { rough: '#5f8038', deep: '#bd9a6c', fair: '#619640', green: '#6fa850', tee: '#649541', sand: '#efe3c8', waste: '#c9a677', wood: '#b08e62', far: '#b99768' },
  tropical: { rough: '#5a7f34', deep: '#8d8f45', fair: '#65983f', green: '#74a94f', tee: '#679741', sand: '#efe6d0', waste: '#b98a5e', wood: '#4d5a2c', far: '#5f8038' },
  heath:    { rough: '#71763f', deep: '#7c6a4c', fair: '#6f9647', green: '#7ca655', tee: '#719548', sand: '#eadfc2', waste: '#cdb98d', wood: '#5b4c33', far: '#62703a' },
  sandbelt: { rough: '#7a7f42', deep: '#9b8a53', fair: '#699548', green: '#75a656', tee: '#6c9449', sand: '#ecdcb8', waste: '#cbb283', wood: '#6b5f3c', far: '#717a41' },
  med:      { rough: '#597a36', deep: '#7f7c40', fair: '#66953f', green: '#75a750', tee: '#699441', sand: '#f3ede0', waste: '#cdb98e', wood: '#6a5a3a', far: '#68773a' },
  snow:     { rough: '#eef3fd', deep: '#dfe8f8', fair: '#8fbf9f', green: '#4f9f70', tee: '#79b08c', sand: '#d9b37c', waste: '#d3def0', wood: '#e6edf9', far: '#e3ebf8' },
  links:    { rough: '#89864e', deep: '#b09c5c', fair: '#84964f', green: '#83a158', tee: '#7d9450', sand: '#e2d2a9', waste: '#cebb8b', wood: '#7c733c', far: '#8b8b49' },
};
export const LIGHT = {
  morning:  { el: 27, az: 95,  sun: '#ffdcab', si: 4.3, sky: '#a9c8ee', gnd: '#6d7046', hi: 2.1, top: '#2f6fbe', hor: '#dbe4e6', fog: .00048, cloud: .30 },
  midday:   { el: 50, az: 165, sun: '#fff3dc', si: 3.9, sky: '#b0d0f5', gnd: '#6f7850', hi: 2.05, top: '#1f63b8', hor: '#c3daea', fog: .00030, cloud: .36 },
  evening:  { el: 19, az: 255, sun: '#ffbd78', si: 4.7, sky: '#a5b6e2', gnd: '#73664a', hi: 2.15, top: '#3b69b0', hor: '#f0d6b8', fog: .00046, cloud: .38 },
  night:    { el: 42, az: 205, sun: '#c4cdff', si: 2.3, sky: '#9aa2ea', gnd: '#8d6796', hi: 3, top: '#0a1033', hor: '#3a2c6e', fog: .0011, cloud: 0, stars: 1 },
  haunted:  { el: 34, az: 200, sun: '#c9e0ff', si: 2.1, sky: '#8f9fd0', gnd: '#5f5a78', hi: 2.7, top: '#060a1a', hor: '#2f3550', fog: .0065, cloud: .25, stars: 1 },
  snow:     { el: 24, az: 225, sun: '#ffd9c4', si: 1.75, sky: '#a9bdf2', gnd: '#8d9ac4', hi: 2.35, top: '#16245c', hor: '#7d7fb4', fog: .0011, cloud: .32, stars: .8 },
  rain:     { el: 44, az: 190, sun: '#dfe6ec', si: .55, sky: '#b4c0cc', gnd: '#5f6656', hi: 2.35, top: '#566472', hor: '#98a4ae', fog: .0016, cloud: 1 },
  fog:      { el: 40, az: 130, sun: '#fff4e2', si: .9, sky: '#d6dde2', gnd: '#83877a', hi: 2.7, top: '#aebac4', hor: '#ccd3d6', fog: .0068, cloud: .85 },
  overcast: { el: 48, az: 190, sun: '#f1f1ee', si: 1.15, sky: '#cdd6de', gnd: '#767a66', hi: 2.75, top: '#8496a8', hor: '#cfd6d9', fog: .00070, cloud: .95 },
};

export const transitLines = [
  {
    id: 'red',
    name: 'Red Line',
    color: '#DA291C',
    previewStops: ['Alewife', 'Harvard', 'Park Street', 'JFK/UMass', 'Ashmont', 'Braintree'],
  },
  {
    id: 'orange',
    name: 'Orange Line',
    color: '#ED8B00',
    previewStops: ['Oak Grove', 'Malden Center', 'North Station', 'State', 'Back Bay', 'Forest Hills'],
  },
  {
    id: 'blue',
    name: 'Blue Line',
    color: '#003DA5',
    previewStops: ['Wonderland', 'Maverick', 'State', 'Government Center', 'Bowdoin'],
  },
  {
    id: 'green',
    name: 'Green Line',
    color: '#00843D',
    previewStops: ['Union Square', 'North Station', 'Government Center', 'Copley', 'Kenmore', 'Heath Street'],
  },
  {
    id: 'silver',
    name: 'Silver Line',
    color: '#7C878E',
    previewStops: ['Chelsea', 'Airport', 'World Trade Center', 'Courthouse', 'South Station'],
  },
  {
    id: 'commuter-rail',
    name: 'Commuter Rail',
    color: '#80276C',
    previewStops: ['North Station', 'South Station', 'Back Bay', 'Route 128', 'Worcester', 'Lowell'],
  },
] as const

export type TransitLine = (typeof transitLines)[number]

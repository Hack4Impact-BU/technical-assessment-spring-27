export const transitLines = [
  {
    id: 'red',
    name: 'Red Line',
    color: '#DA291C',
    cardColor: '#CC525D',
    routeIds: ['Red'],
  },
  {
    id: 'orange',
    name: 'Orange Line',
    color: '#ED8B00',
    cardColor: '#EA835D',
    routeIds: ['Orange'],
  },
  {
    id: 'blue',
    name: 'Blue Line',
    color: '#003DA5',
    cardColor: '#689ED5',
    routeIds: ['Blue'],
  },
  {
    id: 'green',
    name: 'Green Line',
    color: '#00843D',
    cardColor: '#68CC99',
    routeIds: [],
  },
  {
    id: 'silver',
    name: 'Silver Line',
    color: '#7C878E',
    cardColor: '#ADB7B6',
    routeIds: ['741', '742', '743', '751', '749', '746'],
  },
  {
    id: 'commuter-rail',
    name: 'Commuter Rail',
    color: '#80276C',
    cardColor: '#B98CC4',
    routeIds: [
      'CR-Fairmount',
      'CR-NewBedford',
      'CR-Fitchburg',
      'CR-Worcester',
      'CR-Franklin',
      'CR-Greenbush',
      'CR-Haverhill',
      'CR-Kingston',
      'CR-Lowell',
      'CR-Needham',
      'CR-Newburyport',
      'CR-Providence',
      'CR-Foxboro',
    ],
  },
] as const

export type TransitLine = (typeof transitLines)[number]

export const greenBranches = ['B', 'C', 'D', 'E'] as const

export type GreenBranch = (typeof greenBranches)[number]

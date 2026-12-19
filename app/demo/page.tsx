import CentreApp from '../centre-app'

export const metadata = {
  title: 'Try Classfold · Interactive demo',
  description: 'Explore sample classes, track fees and preview a parent reminder. No sign-in needed.'
}

export default function DemoPage(){
  return <CentreApp isDemo />
}

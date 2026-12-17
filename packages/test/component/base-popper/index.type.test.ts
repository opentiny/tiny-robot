import { BasePopper } from '@opentiny/tiny-robot'

const props: InstanceType<typeof BasePopper>['$props'] = {
  appendTo: '#overlay-host',
  offset: { mainAxis: 8, crossAxis: 2 },
  placement: 'bottom-center',
  preventOverflow: true,
  show: true,
}

void props

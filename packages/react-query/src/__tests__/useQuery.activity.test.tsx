import { describe, expect, it } from 'vitest'
import { act, render } from '@testing-library/react'
import * as React from 'react'
import { QueryClient, QueryClientProvider, useQuery } from '..'

// next-sound: a component that subscribes again (an <Activity> shown again) re-renders only for the props it reads.
describe('useQuery under Activity', () => {
  it('does not render a component shown again when only props it does not read changed', async () => {
    const client = new QueryClient()
    client.setQueryData(['key'], 'data')
    let renders = 0
    // Memoized, as a page kept under Activity is: only its own subscriptions can draw it again.
    const Reader = React.memo(function Reader() {
      renders += 1
      const { data } = useQuery({ queryKey: ['key'], queryFn: () => 'data', staleTime: Infinity })
      return <div>{data}</div>
    })
    function App({ hidden }: { hidden: boolean }) {
      return (
        <QueryClientProvider client={client}>
          <React.Activity mode={hidden ? 'hidden' : 'visible'}>
            <Reader />
          </React.Activity>
        </QueryClientProvider>
      )
    }
    const view = render(<App hidden={false} />)
    const shown = renders

    view.rerender(<App hidden />)
    // While hidden the query turns stale: a field the component never reads.
    await act(async () => {
      await client.invalidateQueries({ queryKey: ['key'], refetchType: 'none' })
    })
    const hiddenRenders = renders
    view.rerender(<App hidden={false} />)
    await act(async () => {})

    expect(view.getByText('data')).toBeTruthy()
    // Showing it again draws nothing anew for it.
    expect(renders).toBe(hiddenRenders)
    expect(shown).toBe(1)
  })

  it('renders a component shown again when the data it reads changed', async () => {
    const client = new QueryClient()
    client.setQueryData(['key'], 'old')
    const Reader = React.memo(function Reader() {
      const { data } = useQuery({ queryKey: ['key'], queryFn: () => 'new', staleTime: Infinity })
      return <div>{data}</div>
    })
    function App({ hidden }: { hidden: boolean }) {
      return (
        <QueryClientProvider client={client}>
          <React.Activity mode={hidden ? 'hidden' : 'visible'}>
            <Reader />
          </React.Activity>
        </QueryClientProvider>
      )
    }
    const view = render(<App hidden={false} />)
    view.rerender(<App hidden />)
    await act(async () => {
      client.setQueryData(['key'], 'new')
    })
    view.rerender(<App hidden={false} />)
    await act(async () => {})
    expect(view.getByText('new')).toBeTruthy()
  })
})

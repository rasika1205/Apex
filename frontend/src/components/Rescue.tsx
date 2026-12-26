import React from 'react';
import { Trouble } from './Trouble';

interface RescueProps {
  /** At another place the page gets another try. */
  place: string;
  children: React.ReactNode;
}

interface RescueState {
  failed: boolean;
  place: string;
}

/**
 * Keeps the site standing when a page fails. That also happens to visitors who are here while the site is updated:
 * the files of the old version are gone then, and the page has to load anew.
 */
export class Rescue extends React.Component<RescueProps, RescueState> {
  state = { failed: false, place: this.props.place };

  static getDerivedStateFromError = () => ({ failed: true });

  static getDerivedStateFromProps = ({ place }: RescueProps, state: RescueState) => (
    place === state.place ? null : { failed: false, place }
  );

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="rescue">
        <section className="panel">
          <Trouble onRetry={() => window.location.reload()}>This page could not be loaded.</Trouble>
        </section>
      </div>
    );
  }
}

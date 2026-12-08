/** Typed feature flags. Change a value here to switch a feature for the whole app. */
export interface Features {
  /**
   * Show each member's "question back" on the cards. Off for beginners; the questions stay
   * in the data, schema and engine output for a future learned-investor mode.
   */
  readonly showAdvancedQuestions: boolean;
}

export const FEATURES: Features = {
  showAdvancedQuestions: false,
};

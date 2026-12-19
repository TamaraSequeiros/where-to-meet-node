// Shared ranking for every meeting method: a blend of fairness (how unequal
// the trip is for the two people) and rating. Lower score is better.
//
// Each method measures fairness in its own unit (minutes, meters, ...), so it
// also says how much of that unit one missing star of rating is worth.

const MAX_RATING = 5;

const combined_score = (fairnessGap, rating, gapPerMissingStar) =>
    fairnessGap + (MAX_RATING - (rating || 0)) * gapPerMissingStar;

// Returns the items sorted best first, each with a `score` added.
const rank_by_fairness_and_rating = (items, { fairnessGap, rating, gapPerMissingStar }) =>
    items
        .map((item) => ({ ...item, score: combined_score(fairnessGap(item), rating(item), gapPerMissingStar) }))
        .sort((a, b) => a.score - b.score);

exports.rank_by_fairness_and_rating = rank_by_fairness_and_rating;

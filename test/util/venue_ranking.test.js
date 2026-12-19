const { rank_by_fairness_and_rating } = require('../../src/util/venue_ranking');

const rank = (items, gapPerMissingStar = 2) => rank_by_fairness_and_rating(items, {
    fairnessGap: (item) => item.gap,
    rating: (item) => item.rating,
    gapPerMissingStar
});

describe('rank_by_fairness_and_rating', () => {
    test('puts the fairest venue first when ratings are equal', () => {
        const ranked = rank([
            { id: 'unfair', gap: 10, rating: 4.5 },
            { id: 'fair', gap: 1, rating: 4.5 }
        ]);

        expect(ranked.map((item) => item.id)).toEqual(['fair', 'unfair']);
    });

    test('lets a much better rated venue beat a slightly fairer one', () => {
        // low: 0 + (5 - 2) * 2 = 6. high: 1 + (5 - 5) * 2 = 1.
        const ranked = rank([
            { id: 'low', gap: 0, rating: 2 },
            { id: 'high', gap: 1, rating: 5 }
        ]);

        expect(ranked.map((item) => item.id)).toEqual(['high', 'low']);
        expect(ranked.map((item) => item.score)).toEqual([1, 6]);
    });

    test('treats a missing rating as zero stars', () => {
        const [ranked] = rank([{ id: 'unrated', gap: 0 }]);

        expect(ranked.score).toBe(10);
    });

    test('keeps the other fields of each item', () => {
        const [ranked] = rank([{ id: 'p1', gap: 3, rating: 5, name: 'Bar' }]);

        expect(ranked).toEqual({ id: 'p1', gap: 3, rating: 5, name: 'Bar', score: 3 });
    });
});

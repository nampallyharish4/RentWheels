import React from 'react';
import FeedbackCard from './FeedbackCard';

const feedbacks = [
  {
    id: 1,
    name: 'Madhuvani',
    rating: 5,
    comment:
      'Amazing experience! The car was in perfect condition and the pickup was seamless.',
    date: 'March 15, 2024',
  },
  {
    id: 2,
    name: 'Manasa',
    rating: 4,
    comment:
      'Very convenient and hassle-free rental process. Would definitely recommend.',
    date: 'March 12, 2024',
  },
  {
    id: 3,
    name: 'Kiranmai',
    rating: 5,
    comment:
      'Great selection of vehicles and transparent pricing. The support team was very helpful.',
    date: 'March 10, 2024',
  },
  {
    id: 4,
    name: 'Srinithya',
    rating: 4,
    comment:
      'Smooth booking process and clean vehicle handover. Will book again.',
    date: 'March 8, 2024',
  },
];

const allFeedbacks = [...feedbacks, ...feedbacks];

const FeedbackSection: React.FC = () => {
  const [isPaused, setIsPaused] = React.useState(false);

  return (
    <section className="py-16 md:py-20 bg-white border-b border-secondary-200 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-600 mb-1.5">
              Verified Drivers
            </p>
            <h2 className="font-display text-3xl md:text-4xl font-bold uppercase tracking-tight text-secondary-900">
              Customer Reviews
            </h2>
          </div>
          <p className="text-sm text-secondary-600 max-w-md">
            Real feedback from renters who booked cars and bikes across cities.
          </p>
        </div>

        <div
          className="relative"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
        >
          <div
            className="animate-marquee"
            style={{
              animationPlayState: isPaused ? 'paused' : 'running',
            }}
          >
            {allFeedbacks.map((feedback, index) => (
              <div
                key={`${feedback.id}-${index}`}
                className="w-[320px] sm:w-[380px] flex-shrink-0 pr-5"
              >
                <FeedbackCard {...feedback} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default FeedbackSection;

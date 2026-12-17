import React from 'react';
import { Star } from 'lucide-react';
import Card, { CardContent } from '../ui/Card';

interface FeedbackCardProps {
  name: string;
  rating: number;
  comment: string;
  date: string;
}

const FeedbackCard: React.FC<FeedbackCardProps> = ({
  name,
  rating,
  comment,
  date,
}) => {
  return (
    <Card className="w-full h-full">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-base font-bold text-secondary-900">{name}</h3>
          <span className="text-xs text-secondary-500">{date}</span>
        </div>
        <div className="flex items-center gap-0.5 mb-3">
          {[...Array(5)].map((_, index) => (
            <Star
              key={index}
              size={14}
              className={
                index < rating
                  ? 'text-primary-600 fill-primary-600'
                  : 'text-secondary-300'
              }
            />
          ))}
        </div>
        <p className="text-secondary-600 text-sm leading-relaxed">{comment}</p>
      </CardContent>
    </Card>
  );
};

export default FeedbackCard;


export const getPartnerReviews = async (partner: { name: string; address: string; lat: number; lng: number }): Promise<string> => {
  try {
    const response = await fetch('/api/partner-reviews', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ partner })
    });
    
    if (!response.ok) {
        throw new Error('Failed to fetch reviews');
    }
    
    const data = await response.json();
    return data.text;
  } catch (error) {
    console.error("Error fetching partner reviews:", error);
    return "Avaliações indisponíveis no momento.";
  }
};


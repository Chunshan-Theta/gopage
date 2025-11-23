import { NextRequest, NextResponse } from 'next/server';
import { scraper } from '@/lib/scraper';

export async function POST(request: NextRequest) {
  try {
    const { url, mode, targetFields } = await request.json();

    if (!url || !mode) {
      return NextResponse.json(
        { error: 'URL and mode are required' },
        { status: 400 }
      );
    }

    const result = await scraper.scrape({
      url,
      mode,
      targetFields,
    });

    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}


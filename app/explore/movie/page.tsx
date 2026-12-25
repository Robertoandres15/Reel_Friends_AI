"use client"

import { useState, useEffect } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, Star, Calendar, Clock, Ticket } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useToast } from "@/hooks/use-toast"
import { ListSelector } from "@/components/list-selector"
import { ShareButton } from "@/components/share-button"

interface MovieDetails {
  id: number
  title: string
  overview: string
  poster_path: string | null
  backdrop_path: string | null
  release_date: string
  vote_average: number
  vote_count: number
  runtime: number
  genres: Array<{ id: number; name: string }>
  tagline: string
  status: string
  original_language: string
}

interface WatchProvider {
  display_priority: number
  logo_path: string
  provider_id: number
  provider_name: string
}

interface WatchProviders {
  id: number
  results: {
    [countryCode: string]: {
      link: string
      flatrate?: WatchProvider[]
      rent?: WatchProvider[]
      buy?: WatchProvider[]
    }
  }
}

export default function MovieDetailPage() {
  const searchParams = useSearchParams()
  const id = searchParams.get("id")
  const router = useRouter()
  const { toast } = useToast()
  const [movie, setMovie] = useState<MovieDetails | null>(null)
  const [watchProviders, setWatchProviders] = useState<WatchProviders | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (id) {
      loadMovieDetails()
      loadWatchProviders()
    }
  }, [id])

  const loadMovieDetails = async () => {
    setIsLoading(true)
    try {
      const response = await fetch(`/api/tmdb/details?id=${id}&type=movie`)

      if (!response.ok) {
        throw new Error(`Failed to load movie details: ${response.status}`)
      }

      const data = await response.json()
      setMovie(data)
    } catch (error) {
      console.error("Failed to load movie details:", error)
      toast({
        title: "Failed to load movie details",
        description: "Please try again later",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const loadWatchProviders = async () => {
    try {
      const response = await fetch(`/api/tmdb/watch-providers?id=${id}&type=movie`)
      if (response.ok) {
        const data = await response.json()
        setWatchProviders(data)
      }
    } catch (error) {
      console.error("Failed to load watch providers:", error)
    }
  }

  const getPosterUrl = (posterPath: string | null) => {
    if (!posterPath) return "/placeholder.svg?height=600&width=400"
    return `https://image.tmdb.org/t/p/w500${posterPath}`
  }

  const getBackdropUrl = (backdropPath: string | null) => {
    if (!backdropPath) return "/placeholder.svg?height=400&width=800"
    return `https://image.tmdb.org/t/p/w1280${backdropPath}`
  }

  const getStreamingUrl = (provider: WatchProvider) => {
    const streamingUrls: { [key: string]: string } = {
      Netflix: "https://www.netflix.com",
      "Amazon Prime Video": "https://www.amazon.com/prime-video",
      "Disney Plus": "https://www.disneyplus.com",
      "HBO Max": "https://www.hbomax.com",
      Hulu: "https://www.hulu.com",
      "Apple TV Plus": "https://tv.apple.com",
      "Paramount Plus": "https://www.paramountplus.com",
      Peacock: "https://www.peacocktv.com",
      Crunchyroll: "https://www.crunchyroll.com",
      YouTube: "https://www.youtube.com",
      "Google Play Movies & TV": "https://play.google.com/store/movies",
      Vudu: "https://www.vudu.com",
      "Microsoft Store": "https://www.microsoft.com/en-us/store/movies-and-tv",
    }
    return streamingUrls[provider.provider_name] || "#"
  }

  const handleAMCTickets = () => {
    // AMC API integration would go here
    // For now, redirect to AMC website with search
    const amcUrl = `https://www.amctheatres.com/movies/${movie?.title?.toLowerCase().replace(/\s+/g, "-")}`
    window.open(amcUrl, "_blank")

    toast({
      title: "Redirecting to AMC",
      description: "Opening AMC website to purchase tickets",
    })
  }

  const isInTheaters = () => {
    if (!movie) return false
    const releaseDate = new Date(movie.release_date)
    const now = new Date()
    const daysSinceRelease = (now.getTime() - releaseDate.getTime()) / (1000 * 3600 * 24)
    // Assume movies are in theaters for about 90 days after release
    return daysSinceRelease >= 0 && daysSinceRelease <= 90 && movie.status === "Released"
  }

  if (isLoading) {
    return (
      <div className="min-h-screen pt-[var(--safe-area-inset-top)] pb-[var(--safe-area-inset-bottom)] bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center">
        <div className="text-white text-xl">Loading...</div>
      </div>
    )
  }

  if (!movie) {
    return (
      <div className="min-h-screen pt-[var(--safe-area-inset-top)] pb-[var(--safe-area-inset-bottom)] bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="text-white text-xl mb-4">Movie not found</div>
          <Button asChild variant="outline" className="border-white/20 text-white hover:bg-white/10 bg-transparent">
            <Link href="/explore">Back to Explore</Link>
          </Button>
        </div>
      </div>
    )
  }

  const usProviders = watchProviders?.results?.US

  return (
    <div className="min-h-screen pt-[var(--safe-area-inset-top)] pb-[var(--safe-area-inset-bottom)] bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      {/* Backdrop */}
      <div className="relative h-96 overflow-hidden">
        <Image
          src={getBackdropUrl(movie.backdrop_path) || "/placeholder.svg"}
          alt={movie.title}
          fill
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/50 to-transparent" />

        {/* Back Button */}
        <div className="absolute top-4 left-4">
          <Button
            variant="outline"
            size="sm"
            // Someone opening a shared link has no page to go back to.
            onClick={() => (window.history.length > 1 ? router.back() : router.push("/explore"))}
            className="border-white/20 text-white hover:bg-white/10 bg-black/20 backdrop-blur-sm"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
        </div>
      </div>

      <div className="container mx-auto px-4 -mt-32 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Poster */}
          <div className="lg:col-span-1">
            <Card className="bg-white/5 border-white/10 backdrop-blur-sm">
              <CardContent className="p-0">
                <div className="relative aspect-[2/3] overflow-hidden rounded-lg">
                  <Image
                    src={getPosterUrl(movie.poster_path) || "/placeholder.svg"}
                    alt={movie.title}
                    fill
                    className="object-cover"
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Details */}
          <div className="lg:col-span-2 space-y-6">
            {/* Title and Actions */}
            <div className="space-y-4">
              <div>
                <h1 className="text-4xl font-bold text-white mb-2">{movie.title}</h1>
                {movie.tagline && <p className="text-xl text-slate-300 italic">{movie.tagline}</p>}
              </div>

              <div className="flex flex-wrap gap-4">
                <ListSelector
                  mediaItem={{
                    id: movie.id,
                    title: movie.title,
                    poster_path: movie.poster_path,
                    overview: movie.overview,
                    release_date: movie.release_date,
                    vote_average: movie.vote_average,
                    media_type: "movie",
                  }}
                  actionType="wishlist"
                />
                <ListSelector
                  mediaItem={{
                    id: movie.id,
                    title: movie.title,
                    poster_path: movie.poster_path,
                    overview: movie.overview,
                    release_date: movie.release_date,
                    vote_average: movie.vote_average,
                    media_type: "movie",
                  }}
                  actionType="recommendations"
                />
                <ShareButton type="movie" id={movie.id} title={movie.title} />
              </div>
            </div>

            {/* Meta Info */}
            <div className="flex flex-wrap gap-4 text-slate-300">
              <div className="flex items-center gap-1">
                <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                <span className="font-medium">{movie.vote_average.toFixed(1)}</span>
                <span className="text-sm">({movie.vote_count.toLocaleString()} votes)</span>
              </div>
              <div className="flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                <span>{new Date(movie.release_date).getFullYear()}</span>
              </div>
              <div className="flex items-center gap-1">
                <Clock className="h-4 w-4" />
                <span>{(movie.runtime / 60).toFixed(1)}h</span>
              </div>
              <Badge variant="secondary" className="bg-white/10 text-white">
                {movie.status}
              </Badge>
            </div>

            {/* Genres */}
            <div className="flex flex-wrap gap-2">
              {movie.genres.map((genre) => (
                <Badge key={genre.id} variant="outline" className="border-purple-400 text-purple-300">
                  {genre.name}
                </Badge>
              ))}
            </div>

            {/* Overview */}
            <div>
              <h2 className="text-2xl font-bold text-white mb-3">Overview</h2>
              <p className="text-slate-300 leading-relaxed">{movie.overview}</p>
            </div>

            {/* Streaming Services */}
            {usProviders && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-white">Where to Watch</h3>

                {/* In Theaters */}
                {isInTheaters() && (
                  <div className="mb-4">
                    <h4 className="text-md font-medium text-white mb-2">In Theaters</h4>
                    <Button onClick={handleAMCTickets} className="bg-red-600 hover:bg-red-700 text-white">
                      <Ticket className="h-4 w-4 mr-2" />
                      Buy AMC Tickets
                    </Button>
                  </div>
                )}

                {/* Streaming Services */}
                {usProviders.flatrate && usProviders.flatrate.length > 0 && (
                  <div>
                    <h4 className="text-md font-medium text-white mb-2">Stream</h4>
                    <div className="flex flex-wrap gap-3">
                      {usProviders.flatrate.map((provider) => (
                        <a
                          key={provider.provider_id}
                          href={getStreamingUrl(provider)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="bg-white/10 hover:bg-white/20 rounded-lg px-4 py-2 transition-colors"
                        >
                          <span className="text-white text-sm font-medium">{provider.provider_name}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {/* Rent/Buy */}
                {(usProviders.rent || usProviders.buy) && (
                  <div>
                    <h4 className="text-md font-medium text-white mb-2">Rent or Buy</h4>
                    <div className="flex flex-wrap gap-3">
                      {[...(usProviders.rent || []), ...(usProviders.buy || [])]
                        .filter(
                          (provider, index, self) =>
                            self.findIndex((p) => p.provider_id === provider.provider_id) === index,
                        )
                        .map((provider) => (
                          <a
                            key={provider.provider_id}
                            href={getStreamingUrl(provider)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bg-white/10 hover:bg-white/20 rounded-lg px-4 py-2 transition-colors"
                          >
                            <span className="text-white text-sm font-medium">{provider.provider_name}</span>
                          </a>
                        ))}
                    </div>
                  </div>
                )}

                {/* Attribution to JustWatch as required by TMDB */}
                <p className="text-xs text-slate-400 mt-2">Streaming data provided by JustWatch</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

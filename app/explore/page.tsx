"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger, SheetClose } from "@/components/ui/sheet"
import { Search, Filter, Star, Calendar, Plus, X } from "lucide-react"
import Link from "next/link"
import Image from "next/image"
import { useToast } from "@/hooks/use-toast"
import { useIsMobile } from "@/components/ui/use-mobile"
import type { TMDBMovie, TMDBTVShow, TMDBGenre } from "@/lib/tmdb"
import MobileNavigation from "@/components/MobileNavigation"
import { createClient } from "@/lib/supabase/client"

interface MediaItem extends TMDBMovie, TMDBTVShow {
  media_type?: "movie" | "tv"
}

interface DirectorResult {
  director: {
    id: number
    name: string
    profile_path: string | null
  }
  works: MediaItem[]
}

interface List {
  id: string
  name: string
  type: "wishlist" | "recommendations"
}

interface Friend {
  id: string
  display_name: string
  username: string
}

export default function ExplorePage() {
  const [searchQuery, setSearchQuery] = useState("")
  const [mediaType, setMediaType] = useState<"all" | "movie" | "tv">("all")
  const [selectedGenres, setSelectedGenres] = useState<string[]>([])
  const [selectedYears, setSelectedYears] = useState<string[]>([])
  const [sortBy, setSortBy] = useState("popularity.desc")
  const [inTheaters, setInTheaters] = useState(false)
  const [comingSoon, setComingSoon] = useState(false)
  const [selectedStreamingServices, setSelectedStreamingServices] = useState<string[]>([])
  const [movieDuration, setMovieDuration] = useState("any")
  const [recommendedBy, setRecommendedBy] = useState("0")
  const [selectedDirector, setSelectedDirector] = useState("")
  const [directorSearchQuery, setDirectorSearchQuery] = useState("")
  const [availableDirectors, setAvailableDirectors] = useState<{ id: number; name: string }[]>([])
  const [friends, setFriends] = useState<Friend[]>([])
  const [results, setResults] = useState<MediaItem[]>([])
  const [directorResults, setDirectorResults] = useState<DirectorResult[]>([])
  const [genres, setGenres] = useState<TMDBGenre[]>([])
  const [userLists, setUserLists] = useState<List[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [showMobileFilters, setShowMobileFilters] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [selectedItem, setSelectedItem] = useState<MediaItem | null>(null)
  const [showAddToListDialog, setShowAddToListDialog] = useState(false)
  const [isAddingToList, setIsAddingToList] = useState(false)
  const { toast } = useToast()
  const isMobile = useIsMobile()
  const [error, setError] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(true)
  const [expandedDirectors, setExpandedDirectors] = useState<Set<number>>(new Set())

  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [authLoading, setAuthLoading] = useState(true)

  const streamingServices = [
    { id: "8", name: "Netflix" },
    { id: "9", name: "Amazon Prime Video" },
    { id: "337", name: "Disney+" },
    { id: "15", name: "Hulu" },
    { id: "350", name: "Apple TV+" },
    { id: "531", name: "Paramount+" },
    { id: "387", name: "Peacock" },
    { id: "283", name: "Crunchyroll" },
    { id: "1899", name: "HBO Max" },
  ]

  useEffect(() => {
    checkAuthentication()
  }, [])

  useEffect(() => {
    if (authLoading) return

    loadGenres()
    loadUserLists()
    if (isAuthenticated) {
      loadFriends()
    }
    loadTrending()
  }, [authLoading, isAuthenticated])

  useEffect(() => {
    if (mediaType === "tv") {
      if (inTheaters) {
        setInTheaters(false)
      }
      if (movieDuration !== "any") {
        setMovieDuration("any")
      }
    }
  }, [mediaType]) // Only depend on mediaType, not on the values we're setting

  useEffect(() => {
    // Don't trigger search on initial load or when search query is being used
    if (searchQuery.trim()) return

    // Only trigger search if we have results already (not on initial load)
    if (results.length > 0) {
      const timeoutId = setTimeout(() => {
        handleSearch()
      }, 300) // Debounce filter changes

      return () => clearTimeout(timeoutId)
    }
  }, [
    selectedGenres,
    selectedYears,
    sortBy,
    selectedStreamingServices,
    movieDuration,
    recommendedBy,
    inTheaters,
    comingSoon,
    selectedDirector,
  ])

  const searchDirectors = async (query: string) => {
    if (!query.trim()) {
      setAvailableDirectors([])
      return
    }

    try {
      const response = await fetch(`/api/tmdb/search?q=${encodeURIComponent(query)}`)
      const data = await response.json()

      if (response.ok && data.directors) {
        const directors = data.directors.map((dirResult: any) => ({
          id: dirResult.director.id,
          name: dirResult.director.name,
        }))
        setAvailableDirectors(directors)
      }
    } catch (error) {
      console.error("Failed to search directors:", error)
      setAvailableDirectors([])
    }
  }

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      searchDirectors(directorSearchQuery)
    }, 300)

    return () => clearTimeout(timeoutId)
  }, [directorSearchQuery])

  const loadGenres = async () => {
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 10000) // 10 second timeout

      const [movieResponse, tvResponse] = await Promise.all([
        fetch("/api/tmdb/genres?type=movie", { signal: controller.signal }),
        fetch("/api/tmdb/genres?type=tv", { signal: controller.signal }),
      ])

      clearTimeout(timeoutId)

      const movieContentType = movieResponse.headers.get("content-type")
      const tvContentType = tvResponse.headers.get("content-type")

      if (!movieContentType?.includes("application/json") || !tvContentType?.includes("application/json")) {
        console.error("[v0] Genres API returned non-JSON response")
        setGenres([])
        return
      }

      const [movieGenres, tvGenres] = await Promise.all([movieResponse.json(), tvResponse.json()])

      if (!movieResponse.ok || !tvResponse.ok) {
        console.error("[v0] Genres API error:", movieGenres.error || tvGenres.error)
        setGenres([])
        return
      }

      const allGenres = [...(movieGenres.genres || []), ...(tvGenres.genres || [])]
      const uniqueGenres = allGenres.filter((genre, index, self) => index === self.findIndex((g) => g.id === genre.id))
      setGenres(uniqueGenres)
    } catch (error) {
      if (error.name === "AbortError") {
        console.error("[v0] Genres API request timed out")
      } else {
        console.error("[v0] Failed to load genres:", error)
      }
      setGenres([])
    }
  }

  const loadUserLists = async () => {
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 5000) // 5 second timeout

      const response = await fetch("/api/lists", { signal: controller.signal })
      clearTimeout(timeoutId)

      const data = await response.json()
      if (response.ok) {
        setUserLists(data.lists || [])
      } else {
        setUserLists([])
      }
    } catch (error) {
      if (error.name === "AbortError") {
        console.error("User lists API request timed out")
      } else {
        console.error("Failed to load user lists:", error)
      }
      setUserLists([])
    }
  }

  const checkAuthentication = async () => {
    try {
      const supabase = createClient()
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser()

      if (error) {
        console.log("[v0] Auth check error (non-critical for explore):", error.message)
        setIsAuthenticated(false)
      } else {
        setIsAuthenticated(!!user)
        console.log("[v0] Authentication status:", !!user)
      }
    } catch (error) {
      console.log("[v0] Authentication check failed (non-critical for explore):", error)
      setIsAuthenticated(false)
    } finally {
      setAuthLoading(false)
    }
  }

  const loadFriends = async () => {
    if (!isAuthenticated) {
      console.log("[v0] Skipping friends load - user not authenticated")
      setFriends([])
      return
    }

    try {
      console.log("[v0] Loading friends for Recommended By filter")
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 5000) // 5 second timeout

      const response = await fetch("/api/friends/list?type=friends", { signal: controller.signal })
      clearTimeout(timeoutId)

      const data = await response.json()
      console.log("[v0] Friends API response:", data)

      if (response.ok) {
        const formattedFriends =
          data.friends?.map((friendship: any) => ({
            id: friendship.friend.id,
            display_name: friendship.friend.display_name,
            username: friendship.friend.username,
          })) || []
        console.log("[v0] Formatted friends:", formattedFriends)
        setFriends(formattedFriends)
      } else {
        console.error("[v0] Friends API error:", data.error)
        setFriends([])
      }
    } catch (error) {
      if (error.name === "AbortError") {
        console.error("[v0] Friends API request timed out")
      } else {
        console.error("[v0] Failed to load friends:", error)
      }
      setFriends([])
    }
  }

  const loadTrending = async () => {
    setIsLoading(true)
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 10000) // 10 second timeout

      const response = await fetch("/api/tmdb/trending", { signal: controller.signal })
      clearTimeout(timeoutId)

      const contentType = response.headers.get("content-type")

      if (!contentType || !contentType.includes("application/json")) {
        throw new Error(`Trending API returned non-JSON response: ${response.status} ${response.statusText}`)
      }

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || `Failed to load trending content: ${response.status}`)
      }

      setResults(data.results || [])
      setTotalPages(data.total_pages || 1)
      setCurrentPage(1)
    } catch (error) {
      console.error("[v0] Failed to load trending content:", error)
      if (error.name !== "AbortError") {
        console.error("[v0] Trending API error:", error.message)
      }
      setResults([])
      setTotalPages(1)
      setCurrentPage(1)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSearch = async (page = 1) => {
    if (isLoading) return

    setIsLoading(true)
    setError(null)

    try {
      console.log("[v0] handleSearch called with:", {
        page,
        searchQuery: searchQuery.trim(),
        recommendedBy,
        mediaType,
        selectedGenres,
        selectedYears,
        sortBy,
        inTheaters,
        comingSoon,
        selectedStreamingServices,
        movieDuration,
        selectedDirector,
      })

      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 10000)

      let url = ""
      const params = new URLSearchParams({ page: page.toString() })

      if (searchQuery.trim()) {
        url = "/api/tmdb/search"
        params.append("q", searchQuery.trim())
        console.log("[v0] Using search API for title search")
      } else if (recommendedBy !== "0") {
        url = "/api/recommendations"
        params.append("friend_id", recommendedBy)
        console.log("[v0] Using recommendations API for friend:", recommendedBy)
      } else if (selectedDirector) {
        url = `/api/tmdb/director/${selectedDirector}`
        console.log("[v0] Using director API for director ID:", selectedDirector)
      } else {
        url = "/api/tmdb/discover"
        console.log("[v0] Using discover API")
      }

      if (url === "/api/tmdb/discover") {
        if (mediaType !== "all") params.append("type", mediaType)
        if (selectedGenres.length > 0) params.append("genre", selectedGenres.join(","))
        if (selectedYears.length > 0) params.append("year", selectedYears.join(","))
        if (sortBy) params.append("sort_by", sortBy)
        if (inTheaters) params.append("in_theaters", "true")
        if (comingSoon) params.append("coming_soon", "true")
        if (selectedStreamingServices.length > 0) {
          params.append("streaming_services", selectedStreamingServices.join(","))
        }
        if (movieDuration !== "any") params.append("duration", movieDuration)
      }

      console.log("[v0] Making API call to:", `${url}?${params}`)

      const response = await fetch(`${url}?${params}`, { signal: controller.signal })
      clearTimeout(timeoutId)

      const contentType = response.headers.get("content-type")
      if (!contentType || !contentType.includes("application/json")) {
        throw new Error(`Search API returned non-JSON response: ${response.status} ${response.statusText}`)
      }

      const data = await response.json()
      console.log("[v0] API response:", { status: response.status, dataKeys: Object.keys(data) })

      if (!response.ok) {
        throw new Error(data.error || `HTTP ${response.status}: ${response.statusText}`)
      }

      let results = []
      let directors = []

      if (recommendedBy !== "0") {
        // Recommendations API returns { recommendations: [...] }
        results = data.recommendations || []
        console.log("[v0] Friend recommendations received:", results.length)
        // Transform recommendations to match expected format
        results = results.map((rec: any) => ({
          id: rec.tmdb_id,
          title: rec.title,
          name: rec.title,
          media_type: rec.media_type,
          poster_path: rec.poster_path,
          backdrop_path: rec.backdrop_path,
          overview: rec.overview,
          release_date: rec.release_date,
          first_air_date: rec.first_air_date,
          vote_average: rec.vote_average,
          genre_ids: rec.genre_ids || [],
          recommending_friends: rec.recommending_friends || [],
        }))
      } else if ((searchQuery.trim() || selectedDirector) && url === "/api/tmdb/search") {
        results = data.results || []
        directors = data.directors || []
        console.log("[v0] Search results received:", results.length, "media items,", directors.length, "directors")
      } else if (url.startsWith("/api/tmdb/director/")) {
        results = data.results || []
        directors = data.directors || [] // Use data.directors array instead of wrapping single director
        console.log("[v0] Director API results received:", results.length, "works,", directors.length, "director info")
      } else {
        results = data.results || []
        console.log("[v0] Discover results received:", results.length, "media items")
      }

      if (page === 1) {
        setResults(results)
        setDirectorResults(
          directors.map((d) => ({ director: d, works: results.filter((r) => r.director_id === d.id) })),
        ) // Map director results correctly
        setTotalPages(data.total_pages || 1)
      } else {
        setResults((prev) => [...prev, ...results])
        // Don't append directors on pagination, they're only shown on first page
      }

      setHasMore(results.length === 20)
    } catch (error: any) {
      console.error("[v0] Search error:", error)
      if (error.name === "AbortError") {
        setError("Search request timed out. Please try again.")
      } else {
        setError(error.message || "An error occurred while searching. Please try again.")
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handleApplyFilters = async () => {
    console.log("[v0] Applying filters with recommendedBy:", recommendedBy)
    setCurrentPage(1) // Reset to first page
    await handleSearch(1)
    if (isMobile) {
      setShowMobileFilters(false)
    }
  }

  const handleClearFilters = () => {
    setSelectedGenres([])
    setSelectedYears([])
    setSortBy("popularity.desc")
    setMediaType("all")
    setInTheaters(false)
    setComingSoon(false)
    setSelectedStreamingServices([])
    setMovieDuration("any")
    setRecommendedBy("0")
    setSelectedDirector("")
    setDirectorSearchQuery("")
    setAvailableDirectors([])
    setCurrentPage(1)
    setResults([]) // Clear results first
    setTimeout(() => loadTrending(), 100) // Delay to prevent race condition
    if (isMobile) {
      setShowMobileFilters(false)
    }
  }

  const loadMore = () => {
    if (currentPage < totalPages) {
      const nextPage = currentPage + 1
      setCurrentPage(nextPage)
      handleSearch(nextPage)
    }
  }

  const addToList = async (listId: string) => {
    if (!selectedItem) return

    setIsAddingToList(true)
    try {
      const response = await fetch(`/api/lists/${listId}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tmdb_id: selectedItem.id,
          media_type: getMediaType(selectedItem),
          title: getTitle(selectedItem),
          poster_path: selectedItem.poster_path,
          overview: selectedItem.overview,
          release_date: getReleaseDate(selectedItem),
          rating: selectedItem.vote_average,
        }),
      })

      const data = await response.json()

      if (response.ok) {
        toast({
          title: "Added to list",
          description: `${getTitle(selectedItem)} has been added to your list`,
        })
        setShowAddToListDialog(false)
        setSelectedItem(null)
      } else {
        toast({
          title: "Failed to add to list",
          description: data.error || "An error occurred",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Failed to add to list:", error)
      toast({
        title: "Failed to add to list",
        description: "An error occurred while adding to your list",
        variant: "destructive",
      })
    } finally {
      setIsAddingToList(false)
    }
  }

  const getTitle = (item: MediaItem) => {
    return item.title || item.name || "Unknown Title"
  }

  const getReleaseDate = (item: MediaItem) => {
    return item.release_date || item.first_air_date || ""
  }

  const getMediaType = (item: MediaItem) => {
    if (item.media_type) return item.media_type
    return item.title ? "movie" : "tv"
  }

  const getPosterUrl = (posterPath: string | null) => {
    if (!posterPath) return "/placeholder.svg?height=450&width=300"
    return `https://image.tmdb.org/t/p/w300${posterPath}`
  }

  const toggleStreamingService = (serviceId: string) => {
    setSelectedStreamingServices((prev) =>
      prev.includes(serviceId) ? prev.filter((id) => id !== serviceId) : [...prev, serviceId],
    )
  }

  const toggleDirectorExpansion = (directorId: number) => {
    setExpandedDirectors((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(directorId)) {
        newSet.delete(directorId)
      } else {
        newSet.add(directorId)
      }
      return newSet
    })
  }

  return (
    <div className="min-h-screen pt-[var(--safe-area-inset-top)] pb-[var(--safe-area-inset-bottom)] bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <div className="container mx-auto px-4 py-8 pb-20 md:pb-8">
        <nav className="hidden md:flex items-center justify-center gap-4 sm:gap-8 mb-8 p-3 sm:p-4 bg-slate-800/80 backdrop-blur-sm rounded-lg border border-slate-600 overflow-x-auto">
          <Link
            href="/feed"
            className="flex items-center gap-2 text-slate-200 hover:text-white transition-colors whitespace-nowrap text-sm sm:text-base"
          >
            <span>Feed</span>
          </Link>
          <Link
            href="/explore"
            className="flex items-center gap-2 text-purple-400 font-medium whitespace-nowrap text-sm sm:text-base"
          >
            <span>Explore</span>
          </Link>
          <Link
            href="/friends"
            className="flex items-center gap-2 text-slate-200 hover:text-white transition-colors whitespace-nowrap text-sm sm:text-base"
          >
            <span>Friends</span>
          </Link>
          <Link
            href="/lists"
            className="flex items-center gap-2 text-slate-200 hover:text-white transition-colors whitespace-nowrap text-sm sm:text-base"
          >
            <span>Lists</span>
          </Link>
          <Link
            href="/profile"
            className="flex items-center gap-2 text-slate-200 hover:text-white transition-colors whitespace-nowrap text-sm sm:text-base"
          >
            <span>Profile</span>
          </Link>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Explore Movies & TV</h1>
          <div className="flex gap-2">
            {isMobile ? (
              <Sheet open={showMobileFilters} onOpenChange={setShowMobileFilters}>
                <SheetTrigger asChild>
                  <Button
                    variant="outline"
                    className="border-slate-600 text-slate-200 hover:bg-slate-700 bg-slate-800/60 flex-1 sm:flex-none"
                  >
                    <Filter className="h-4 w-4 mr-2" />
                    Filters
                  </Button>
                </SheetTrigger>
                <SheetContent side="bottom" className="bg-slate-900 border-slate-700 max-h-[85vh]">
                  <SheetClose asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="absolute right-4 top-4 z-10 h-8 w-8 p-0 text-white hover:bg-white/20 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                      <span className="sr-only">Close</span>
                    </Button>
                  </SheetClose>
                  <SheetHeader>
                    <SheetTitle className="text-white">Filters</SheetTitle>
                  </SheetHeader>
                  <div className="overflow-y-auto max-h-[calc(85vh-80px)] px-4 pb-6">
                    <div className="space-y-6 pt-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-white text-sm mb-2 block">Type</label>
                          <Select
                            value={mediaType}
                            onValueChange={(value: "all" | "movie" | "tv") => setMediaType(value)}
                          >
                            <SelectTrigger className="bg-white/10 border-white/20 text-white">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="z-[9999] bg-slate-800 border-slate-600">
                              <SelectItem
                                value="all"
                                className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                              >
                                All
                              </SelectItem>
                              <SelectItem
                                value="movie"
                                className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                              >
                                Movies
                              </SelectItem>
                              <SelectItem
                                value="tv"
                                className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                              >
                                TV Shows
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div>
                          <label className="text-white text-sm mb-2 block">Genre</label>
                          <Select
                            value=""
                            onValueChange={(value) => {
                              if (selectedGenres.includes(value)) {
                                setSelectedGenres(selectedGenres.filter((id) => id !== value))
                              } else {
                                setSelectedGenres([...selectedGenres, value])
                              }
                            }}
                          >
                            <SelectTrigger className="bg-white/10 border-white/20 text-white">
                              <SelectValue
                                placeholder={
                                  selectedGenres.length === 0
                                    ? "Any Genre"
                                    : selectedGenres.length === 1
                                      ? genres.find((g) => g.id.toString() === selectedGenres[0])?.name || "Any Genre"
                                      : `${selectedGenres.length} genres selected`
                                }
                              />
                            </SelectTrigger>
                            <SelectContent className="z-[9999] bg-slate-800 border-slate-600 max-h-[200px] overflow-y-auto">
                              {genres.map((genre) => (
                                <SelectItem
                                  key={genre.id}
                                  value={genre.id.toString()}
                                  className={`text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white cursor-pointer ${
                                    selectedGenres.includes(genre.id.toString()) ? "bg-purple-600 text-white" : ""
                                  }`}
                                >
                                  {selectedGenres.includes(genre.id.toString()) ? "✓ " : ""}
                                  {genre.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div>
                          <label className="text-white text-sm mb-2 block">Year</label>
                          <Select
                            value=""
                            onValueChange={(value) => {
                              if (selectedYears.includes(value)) {
                                setSelectedYears(selectedYears.filter((y) => y !== value))
                              } else {
                                setSelectedYears([...selectedYears, value])
                              }
                            }}
                          >
                            <SelectTrigger className="bg-white/10 border-white/20 text-white">
                              <SelectValue
                                placeholder={
                                  selectedYears.length === 0
                                    ? "Any Year"
                                    : selectedYears.length === 1
                                      ? selectedYears[0]
                                      : `${selectedYears.length} years selected`
                                }
                              />
                            </SelectTrigger>
                            <SelectContent className="z-[9999] bg-slate-800 border-slate-600 max-h-[200px] overflow-y-auto">
                              {Array.from({ length: 30 }, (_, i) => new Date().getFullYear() - i).map((year) => (
                                <SelectItem
                                  key={year}
                                  value={year.toString()}
                                  className={`text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white cursor-pointer ${
                                    selectedYears.includes(year.toString()) ? "bg-purple-600 text-white" : ""
                                  }`}
                                >
                                  {selectedYears.includes(year.toString()) ? "✓ " : ""}
                                  {year}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-white text-sm mb-2 block">Sort By</label>
                          <Select value={sortBy} onValueChange={setSortBy}>
                            <SelectTrigger className="bg-white/10 border-white/20 text-white">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="z-[9999] bg-slate-800 border-slate-600">
                              <SelectItem
                                value="popularity.desc"
                                className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                              >
                                Most Popular
                              </SelectItem>
                              <SelectItem
                                value="vote_average.desc"
                                className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                              >
                                Highest Rated
                              </SelectItem>
                              <SelectItem
                                value="release_date.desc"
                                className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                              >
                                Newest
                              </SelectItem>
                              <SelectItem
                                value="title.asc"
                                className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                              >
                                A-Z
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div>
                          <label className="text-white text-sm mb-2 block">Duration</label>
                          <Select value={movieDuration} onValueChange={setMovieDuration} disabled={mediaType === "tv"}>
                            <SelectTrigger
                              className={
                                mediaType === "tv"
                                  ? "bg-slate-800/60 border-slate-600 text-slate-400 cursor-not-allowed"
                                  : "bg-white/10 border-white/20 text-white"
                              }
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="z-[9999] bg-slate-800 border-slate-600">
                              <SelectItem
                                value="any"
                                className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                              >
                                Any Duration
                              </SelectItem>
                              <SelectItem
                                value="0-90"
                                className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                              >
                                Under 90 min
                              </SelectItem>
                              <SelectItem
                                value="90-120"
                                className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                              >
                                90-120 min
                              </SelectItem>
                              <SelectItem
                                value="120-150"
                                className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                              >
                                120-150 min
                              </SelectItem>
                              <SelectItem
                                value="150-999"
                                className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                              >
                                Over 150 min
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div>
                        <label className="text-white text-sm mb-2 block">Recommended By</label>
                        <Select value={recommendedBy} onValueChange={setRecommendedBy}>
                          <SelectTrigger className="bg-white/10 border-white/20 text-white">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="z-[9999] bg-slate-800 border-slate-600 max-h-[200px] overflow-y-auto">
                            <SelectItem
                              value="0"
                              className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                            >
                              Anyone
                            </SelectItem>
                            {!isAuthenticated ? (
                              <SelectItem value="login" className="text-slate-400 cursor-not-allowed" disabled>
                                Login to see friends
                              </SelectItem>
                            ) : friends.length === 0 ? (
                              <SelectItem value="no-friends" className="text-slate-400 cursor-not-allowed" disabled>
                                No friends yet
                              </SelectItem>
                            ) : (
                              friends.map((friend) => (
                                <SelectItem
                                  key={friend.id}
                                  value={friend.id}
                                  className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                                  onClick={() => console.log("[v0] Friend selected:", friend.display_name, friend.id)}
                                >
                                  {friend.display_name} (@{friend.username})
                                </SelectItem>
                              ))
                            )}
                          </SelectContent>
                        </Select>
                      </div>

                      <div>
                        <label className="text-white text-sm mb-2 block">Availability</label>
                        <div className="space-y-2">
                          <Button
                            variant={inTheaters ? "default" : "outline"}
                            onClick={() => setInTheaters(!inTheaters)}
                            disabled={mediaType === "tv"}
                            className={
                              mediaType === "tv"
                                ? "border-slate-600 text-slate-400 bg-slate-800/60 cursor-not-allowed w-full"
                                : inTheaters
                                  ? "bg-purple-600 hover:bg-purple-700 text-white w-full"
                                  : "border-white/20 text-white hover:bg-white/20 bg-white/10 w-full"
                            }
                          >
                            {inTheaters ? "✓ " : ""}In Theaters
                          </Button>
                          <Button
                            variant={comingSoon ? "default" : "outline"}
                            onClick={() => setComingSoon(!comingSoon)}
                            className={
                              comingSoon
                                ? "bg-purple-600 hover:bg-purple-700 text-white w-full"
                                : "border-white/20 text-white hover:bg-white/20 bg-white/10 w-full"
                            }
                          >
                            {comingSoon ? "✓ " : ""}Coming Soon
                          </Button>
                        </div>
                      </div>

                      <div>
                        <label className="text-white text-sm mb-2 block">Streaming Services</label>
                        <div className="flex flex-wrap gap-2">
                          {streamingServices.map((service) => (
                            <Button
                              key={service.id}
                              variant={selectedStreamingServices.includes(service.id) ? "default" : "outline"}
                              size="sm"
                              onClick={() => toggleStreamingService(service.id)}
                              className={
                                selectedStreamingServices.includes(service.id)
                                  ? "bg-purple-600 hover:bg-purple-700 text-white text-xs h-8"
                                  : "border-white/20 text-white hover:bg-white/20 bg-white/10 text-xs h-8"
                              }
                            >
                              {selectedStreamingServices.includes(service.id) ? "✓ " : ""}
                              {service.name}
                            </Button>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-col gap-3 pt-4 border-t border-white/10 sticky bottom-0 bg-slate-900 pb-4">
                        <Button onClick={handleApplyFilters} className="bg-purple-600 hover:bg-purple-700 h-12">
                          Apply Filters
                        </Button>
                        <Button
                          variant="outline"
                          onClick={handleClearFilters}
                          className="border-white/20 text-white hover:bg-white/20 bg-white/10 h-12"
                        >
                          Clear All
                        </Button>
                      </div>
                    </div>
                  </div>
                </SheetContent>
              </Sheet>
            ) : (
              <Button
                variant="outline"
                onClick={() => setShowFilters(!showFilters)}
                className="border-slate-600 text-slate-200 hover:bg-slate-700 bg-slate-800/60"
              >
                <Filter className="h-4 w-4 mr-2" />
                Filters
              </Button>
            )}
            <Button
              variant="outline"
              asChild
              className="border-white/20 text-white hover:bg-white/10 bg-transparent flex-1 sm:flex-none"
            >
              <Link href="/lists">My Lists</Link>
            </Button>
          </div>
        </div>

        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-4 w-4" />
            <Input
              placeholder="Search for movies, TV shows..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyPress={(e) => e.key === "Enter" && handleSearch()}
              className="pl-10 pr-20 bg-white/10 border-white/20 text-white placeholder:text-slate-400 h-12 sm:h-10"
            />
            <Button
              onClick={() => handleSearch()}
              className="absolute right-2 top-1/2 transform -translate-y-1/2 bg-purple-600 hover:bg-purple-700 h-8"
              size="sm"
            >
              Search
            </Button>
          </div>
        </div>

        {showFilters && !isMobile && (
          <Card className="bg-slate-800/80 border-slate-600 backdrop-blur-sm mb-6">
            <CardContent className="p-4">
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                <div>
                  <label className="text-white text-sm mb-2 block">Type</label>
                  <Select value={mediaType} onValueChange={(value: "all" | "movie" | "tv") => setMediaType(value)}>
                    <SelectTrigger className="bg-white/10 border-white/20 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="z-[9999] bg-slate-800 border-slate-600">
                      <SelectItem
                        value="all"
                        className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                      >
                        All
                      </SelectItem>
                      <SelectItem
                        value="movie"
                        className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                      >
                        Movies
                      </SelectItem>
                      <SelectItem
                        value="tv"
                        className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                      >
                        TV Shows
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-white text-sm mb-2 block">Genre</label>
                  <Select
                    value=""
                    onValueChange={(value) => {
                      if (selectedGenres.includes(value)) {
                        setSelectedGenres(selectedGenres.filter((id) => id !== value))
                      } else {
                        setSelectedGenres([...selectedGenres, value])
                      }
                    }}
                  >
                    <SelectTrigger className="bg-white/10 border-white/20 text-white">
                      <SelectValue
                        placeholder={
                          selectedGenres.length === 0
                            ? "Any Genre"
                            : selectedGenres.length === 1
                              ? genres.find((g) => g.id.toString() === selectedGenres[0])?.name || "Any Genre"
                              : `${selectedGenres.length} genres selected`
                        }
                      />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-600 text-slate-200 max-h-[200px] overflow-y-auto">
                      {genres.map((genre) => (
                        <SelectItem
                          key={genre.id}
                          value={genre.id.toString()}
                          className={`text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white cursor-pointer ${
                            selectedGenres.includes(genre.id.toString()) ? "bg-purple-600 text-white" : ""
                          }`}
                        >
                          {selectedGenres.includes(genre.id.toString()) ? "✓ " : ""}
                          {genre.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-white text-sm mb-2 block">Year</label>
                  <Select
                    value=""
                    onValueChange={(value) => {
                      if (selectedYears.includes(value)) {
                        setSelectedYears(selectedYears.filter((y) => y !== value))
                      } else {
                        setSelectedYears([...selectedYears, value])
                      }
                    }}
                  >
                    <SelectTrigger className="bg-white/10 border-white/20 text-white">
                      <SelectValue
                        placeholder={
                          selectedYears.length === 0
                            ? "Any Year"
                            : selectedYears.length === 1
                              ? selectedYears[0]
                              : `${selectedYears.length} years selected`
                        }
                      />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-600 text-slate-200 max-h-[200px] overflow-y-auto">
                      {Array.from({ length: 30 }, (_, i) => new Date().getFullYear() - i).map((year) => (
                        <SelectItem
                          key={year}
                          value={year.toString()}
                          className={`text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white cursor-pointer ${
                            selectedYears.includes(year.toString()) ? "bg-purple-600 text-white" : ""
                          }`}
                        >
                          {selectedYears.includes(year.toString()) ? "✓ " : ""}
                          {year}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-white text-sm mb-2 block">Sort By</label>
                  <Select value={sortBy} onValueChange={setSortBy}>
                    <SelectTrigger className="bg-white/10 border-white/20 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="z-[9999] bg-slate-800 border-slate-600">
                      <SelectItem
                        value="popularity.desc"
                        className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                      >
                        Most Popular
                      </SelectItem>
                      <SelectItem
                        value="vote_average.desc"
                        className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                      >
                        Highest Rated
                      </SelectItem>
                      <SelectItem
                        value="release_date.desc"
                        className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                      >
                        Newest
                      </SelectItem>
                      <SelectItem
                        value="title.asc"
                        className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                      >
                        A-Z
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-white text-sm mb-2 block">Duration</label>
                  <Select value={movieDuration} onValueChange={setMovieDuration} disabled={mediaType === "tv"}>
                    <SelectTrigger
                      className={
                        mediaType === "tv"
                          ? "bg-slate-800/60 border-slate-600 text-slate-400 cursor-not-allowed"
                          : "bg-white/10 border-white/20 text-white"
                      }
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="z-[9999] bg-slate-800 border-slate-600">
                      <SelectItem
                        value="any"
                        className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                      >
                        Any Duration
                      </SelectItem>
                      <SelectItem
                        value="0-90"
                        className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                      >
                        Under 90 min
                      </SelectItem>
                      <SelectItem
                        value="90-120"
                        className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                      >
                        90-120 min
                      </SelectItem>
                      <SelectItem
                        value="120-150"
                        className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                      >
                        120-150 min
                      </SelectItem>
                      <SelectItem
                        value="150-999"
                        className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                      >
                        Over 150 min
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                <div>
                  <label className="text-white text-sm mb-2 block">Recommended By</label>
                  <Select value={recommendedBy} onValueChange={setRecommendedBy}>
                    <SelectTrigger className="bg-white/10 border-white/20 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="z-[9999] bg-slate-800 border-slate-600">
                      <SelectItem
                        value="0"
                        className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                      >
                        Anyone
                      </SelectItem>
                      {!isAuthenticated ? (
                        <SelectItem value="login" className="text-slate-400 cursor-not-allowed" disabled>
                          Login to see friends
                        </SelectItem>
                      ) : friends.length === 0 ? (
                        <SelectItem value="no-friends" className="text-slate-400 cursor-not-allowed" disabled>
                          No friends yet
                        </SelectItem>
                      ) : (
                        friends.map((friend) => (
                          <SelectItem
                            key={friend.id}
                            value={friend.id}
                            className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                          >
                            {friend.display_name || friend.username}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-white text-sm mb-2 block">Director</label>
                  <div className="relative">
                    <Input
                      placeholder="Search directors..."
                      value={directorSearchQuery}
                      onChange={(e) => setDirectorSearchQuery(e.target.value)}
                      className="bg-white/10 border-white/20 text-white placeholder:text-slate-400"
                    />
                    {availableDirectors.length > 0 && (
                      <div className="absolute top-full left-0 right-0 z-[9999] bg-slate-800 border border-slate-600 rounded-md mt-1 max-h-40 overflow-y-auto">
                        {availableDirectors.map((director) => (
                          <button
                            key={director.id}
                            onClick={() => {
                              setSelectedDirector(director.id.toString())
                              setDirectorSearchQuery(director.name)
                              setAvailableDirectors([])
                            }}
                            className="w-full text-left px-3 py-2 text-slate-200 hover:bg-slate-700"
                          >
                            {director.name}
                          </button>
                        ))}
                      </div>
                    )}
                    {selectedDirector && (
                      <button
                        onClick={() => {
                          setSelectedDirector("")
                          setDirectorSearchQuery("")
                        }}
                        className="absolute right-2 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                <div>
                  <label className="text-white text-sm mb-2 block">Availability</label>
                  <div className="space-y-2">
                    <Button
                      variant={inTheaters ? "default" : "outline"}
                      onClick={() => setInTheaters(!inTheaters)}
                      disabled={mediaType === "tv"}
                      className={
                        mediaType === "tv"
                          ? "border-slate-600 text-slate-400 bg-slate-800/60 cursor-not-allowed w-full"
                          : inTheaters
                            ? "bg-purple-600 hover:bg-purple-700 text-white w-full"
                            : "border-white/20 text-white hover:bg-white/20 bg-white/10 w-full"
                      }
                    >
                      {inTheaters ? "✓ " : ""}In Theaters
                    </Button>
                    <Button
                      variant={comingSoon ? "default" : "outline"}
                      onClick={() => setComingSoon(!comingSoon)}
                      className={
                        comingSoon
                          ? "bg-purple-600 hover:bg-purple-700 text-white w-full"
                          : "border-white/20 text-white hover:bg-white/20 bg-white/10 w-full"
                      }
                    >
                      {comingSoon ? "✓ " : ""}Coming Soon
                    </Button>
                  </div>
                </div>

                <div>
                  <label className="text-white text-sm mb-2 block">Streaming Services</label>
                  <div className="flex flex-wrap gap-2">
                    {streamingServices.map((service) => (
                      <Button
                        key={service.id}
                        variant={selectedStreamingServices.includes(service.id) ? "default" : "outline"}
                        size="sm"
                        onClick={() => toggleStreamingService(service.id)}
                        className={
                          selectedStreamingServices.includes(service.id)
                            ? "bg-purple-600 hover:bg-purple-700 text-white text-xs"
                            : "border-white/20 text-white hover:bg-white/20 bg-white/10 text-xs"
                        }
                      >
                        {selectedStreamingServices.includes(service.id) ? "✓ " : ""}
                        {service.name}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex gap-2 mt-4">
                <Button onClick={handleApplyFilters} className="bg-purple-600 hover:bg-purple-700">
                  Apply Filters
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setSelectedGenres([])
                    setSelectedYears([])
                    setSortBy("popularity.desc")
                    setMediaType("all")
                    setInTheaters(false)
                    setComingSoon(false)
                    setSelectedStreamingServices([])
                    setMovieDuration("any")
                    setRecommendedBy("0")
                    setSelectedDirector("")
                    setDirectorSearchQuery("")
                    setAvailableDirectors([])
                    loadTrending()
                  }}
                  className="border-white/20 text-white hover:bg-white/20 bg-white/10"
                >
                  Clear All
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Mobile filters section */}
        {isMobile && (
          <Sheet open={showMobileFilters} onOpenChange={setShowMobileFilters}>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                className="border-slate-600 text-slate-200 hover:bg-slate-700 bg-slate-800/60 flex-1 sm:flex-none"
              >
                <Filter className="h-4 w-4 mr-2" />
                Filters
              </Button>
            </SheetTrigger>
            <SheetContent side="bottom" className="bg-slate-900 border-slate-700 max-h-[85vh]">
              <SheetClose asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="absolute right-4 top-4 z-10 h-8 w-8 p-0 text-white hover:bg-white/20 hover:text-white"
                >
                  <X className="h-4 w-4" />
                  <span className="sr-only">Close</span>
                </Button>
              </SheetClose>
              <SheetHeader>
                <SheetTitle className="text-white">Filters</SheetTitle>
              </SheetHeader>
              <div className="overflow-y-auto max-h-[calc(85vh-80px)] px-4 pb-6">
                <div className="space-y-6 pt-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-white text-sm mb-2 block">Type</label>
                      <Select value={mediaType} onValueChange={(value: "all" | "movie" | "tv") => setMediaType(value)}>
                        <SelectTrigger className="bg-white/10 border-white/20 text-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="z-[9999] bg-slate-800 border-slate-600">
                          <SelectItem
                            value="all"
                            className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                          >
                            All
                          </SelectItem>
                          <SelectItem
                            value="movie"
                            className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                          >
                            Movies
                          </SelectItem>
                          <SelectItem
                            value="tv"
                            className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                          >
                            TV Shows
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label className="text-white text-sm mb-2 block">Genre</label>
                      <Select
                        value=""
                        onValueChange={(value) => {
                          if (selectedGenres.includes(value)) {
                            setSelectedGenres(selectedGenres.filter((id) => id !== value))
                          } else {
                            setSelectedGenres([...selectedGenres, value])
                          }
                        }}
                      >
                        <SelectTrigger className="bg-white/10 border-white/20 text-white">
                          <SelectValue
                            placeholder={
                              selectedGenres.length === 0
                                ? "Any Genre"
                                : selectedGenres.length === 1
                                  ? genres.find((g) => g.id.toString() === selectedGenres[0])?.name || "Any Genre"
                                  : `${selectedGenres.length} genres selected`
                            }
                          />
                        </SelectTrigger>
                        <SelectContent className="z-[9999] bg-slate-800 border-slate-600 max-h-[200px] overflow-y-auto">
                          {genres.map((genre) => (
                            <SelectItem
                              key={genre.id}
                              value={genre.id.toString()}
                              className={`text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white cursor-pointer ${
                                selectedGenres.includes(genre.id.toString()) ? "bg-purple-600 text-white" : ""
                              }`}
                            >
                              {selectedGenres.includes(genre.id.toString()) ? "✓ " : ""}
                              {genre.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label className="text-white text-sm mb-2 block">Year</label>
                      <Select
                        value=""
                        onValueChange={(value) => {
                          if (selectedYears.includes(value)) {
                            setSelectedYears(selectedYears.filter((y) => y !== value))
                          } else {
                            setSelectedYears([...selectedYears, value])
                          }
                        }}
                      >
                        <SelectTrigger className="bg-white/10 border-white/20 text-white">
                          <SelectValue
                            placeholder={
                              selectedYears.length === 0
                                ? "Any Year"
                                : selectedYears.length === 1
                                  ? selectedYears[0]
                                  : `${selectedYears.length} years selected`
                            }
                          />
                        </SelectTrigger>
                        <SelectContent className="z-[9999] bg-slate-800 border-slate-600 max-h-[200px] overflow-y-auto">
                          {Array.from({ length: 30 }, (_, i) => new Date().getFullYear() - i).map((year) => (
                            <SelectItem
                              key={year}
                              value={year.toString()}
                              className={`text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white cursor-pointer ${
                                selectedYears.includes(year.toString()) ? "bg-purple-600 text-white" : ""
                              }`}
                            >
                              {selectedYears.includes(year.toString()) ? "✓ " : ""}
                              {year}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-white text-sm mb-2 block">Sort By</label>
                      <Select value={sortBy} onValueChange={setSortBy}>
                        <SelectTrigger className="bg-white/10 border-white/20 text-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="z-[9999] bg-slate-800 border-slate-600">
                          <SelectItem
                            value="popularity.desc"
                            className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                          >
                            Most Popular
                          </SelectItem>
                          <SelectItem
                            value="vote_average.desc"
                            className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                          >
                            Highest Rated
                          </SelectItem>
                          <SelectItem
                            value="release_date.desc"
                            className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                          >
                            Newest
                          </SelectItem>
                          <SelectItem
                            value="title.asc"
                            className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                          >
                            A-Z
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label className="text-white text-sm mb-2 block">Duration</label>
                      <Select value={movieDuration} onValueChange={setMovieDuration} disabled={mediaType === "tv"}>
                        <SelectTrigger
                          className={
                            mediaType === "tv"
                              ? "bg-slate-800/60 border-slate-600 text-slate-400 cursor-not-allowed"
                              : "bg-white/10 border-white/20 text-white"
                          }
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="z-[9999] bg-slate-800 border-slate-600">
                          <SelectItem
                            value="any"
                            className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                          >
                            Any Duration
                          </SelectItem>
                          <SelectItem
                            value="0-90"
                            className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                          >
                            Under 90 min
                          </SelectItem>
                          <SelectItem
                            value="90-120"
                            className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                          >
                            90-120 min
                          </SelectItem>
                          <SelectItem
                            value="120-150"
                            className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                          >
                            120-150 min
                          </SelectItem>
                          <SelectItem
                            value="150-999"
                            className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                          >
                            Over 150 min
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div>
                    <label className="text-white text-sm mb-2 block">Director</label>
                    <div className="relative">
                      <Input
                        placeholder="Search directors..."
                        value={directorSearchQuery}
                        onChange={(e) => setDirectorSearchQuery(e.target.value)}
                        className="bg-white/10 border-white/20 text-white placeholder:text-slate-400"
                      />
                      {availableDirectors.length > 0 && (
                        <div className="absolute top-full left-0 right-0 z-[9999] bg-slate-800 border border-slate-600 rounded-md mt-1 max-h-40 overflow-y-auto">
                          {availableDirectors.map((director) => (
                            <button
                              key={director.id}
                              onClick={() => {
                                setSelectedDirector(director.id.toString())
                                setDirectorSearchQuery(director.name)
                                setAvailableDirectors([])
                              }}
                              className="w-full text-left px-3 py-2 text-slate-200 hover:bg-slate-700"
                            >
                              {director.name}
                            </button>
                          ))}
                        </div>
                      )}
                      {selectedDirector && (
                        <button
                          onClick={() => {
                            setSelectedDirector("")
                            setDirectorSearchQuery("")
                          }}
                          className="absolute right-2 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-white"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="text-white text-sm mb-2 block">Recommended By</label>
                    <Select value={recommendedBy} onValueChange={setRecommendedBy}>
                      <SelectTrigger className="bg-white/10 border-white/20 text-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="z-[9999] bg-slate-800 border-slate-600 max-h-[200px] overflow-y-auto">
                        <SelectItem
                          value="0"
                          className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                        >
                          Anyone
                        </SelectItem>
                        {!isAuthenticated ? (
                          <SelectItem value="login" className="text-slate-400 cursor-not-allowed" disabled>
                            Login to see friends
                          </SelectItem>
                        ) : friends.length === 0 ? (
                          <SelectItem value="no-friends" className="text-slate-400 cursor-not-allowed" disabled>
                            No friends yet
                          </SelectItem>
                        ) : (
                          friends.map((friend) => (
                            <SelectItem
                              key={friend.id}
                              value={friend.id}
                              className="text-slate-200 hover:bg-slate-700 hover:text-white focus:bg-slate-700 focus:text-white"
                            >
                              {friend.display_name} (@{friend.username})
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="text-white text-sm mb-2 block">Availability</label>
                    <div className="space-y-2">
                      <Button
                        variant={inTheaters ? "default" : "outline"}
                        onClick={() => setInTheaters(!inTheaters)}
                        disabled={mediaType === "tv"}
                        className={
                          mediaType === "tv"
                            ? "border-slate-600 text-slate-400 bg-slate-800/60 cursor-not-allowed w-full"
                            : inTheaters
                              ? "bg-purple-600 hover:bg-purple-700 text-white w-full"
                              : "border-white/20 text-white hover:bg-white/20 bg-white/10 w-full"
                        }
                      >
                        {inTheaters ? "✓ " : ""}In Theaters
                      </Button>
                      <Button
                        variant={comingSoon ? "default" : "outline"}
                        onClick={() => setComingSoon(!comingSoon)}
                        className={
                          comingSoon
                            ? "bg-purple-600 hover:bg-purple-700 text-white w-full"
                            : "border-white/20 text-white hover:bg-white/20 bg-white/10 w-full"
                        }
                      >
                        {comingSoon ? "✓ " : ""}Coming Soon
                      </Button>
                    </div>
                  </div>

                  <div>
                    <label className="text-white text-sm mb-2 block">Streaming Services</label>
                    <div className="flex flex-wrap gap-2">
                      {streamingServices.map((service) => (
                        <Button
                          key={service.id}
                          variant={selectedStreamingServices.includes(service.id) ? "default" : "outline"}
                          size="sm"
                          onClick={() => toggleStreamingService(service.id)}
                          className={
                            selectedStreamingServices.includes(service.id)
                              ? "bg-purple-600 hover:bg-purple-700 text-white text-xs h-8"
                              : "border-white/20 text-white hover:bg-white/20 bg-white/10 text-xs h-8"
                          }
                        >
                          {selectedStreamingServices.includes(service.id) ? "✓ " : ""}
                          {service.name}
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 pt-4 border-t border-white/10 sticky bottom-0 bg-slate-900 pb-4">
                    <Button onClick={handleApplyFilters} className="bg-purple-600 hover:bg-purple-700 h-12">
                      Apply Filters
                    </Button>
                    <Button
                      variant="outline"
                      onClick={handleClearFilters}
                      className="border-white/20 text-white hover:bg-white/20 bg-white/10 h-12"
                    >
                      Clear All
                    </Button>
                  </div>
                </div>
              </div>
            </SheetContent>
          </Sheet>
        )}

        {error && (
          <div className="mb-6 p-4 bg-red-900/50 border border-red-700 rounded-lg text-red-200">
            <p>{error}</p>
          </div>
        )}

        {directorResults.length > 0 && (
          <div className="mb-8">
            <h2 className="text-xl font-semibold text-white mb-4">Directors</h2>
            <div className="space-y-6">
              {directorResults.map((directorResult) => {
                const isExpanded = expandedDirectors.has(directorResult.director.id)
                const worksToShow = isExpanded ? directorResult.works : directorResult.works.slice(0, 5)

                return (
                  <div
                    key={directorResult.director.id}
                    className="bg-slate-800/60 rounded-lg p-4 border border-slate-600"
                  >
                    <div className="flex items-center gap-4 mb-4">
                      <div className="w-16 h-16 rounded-full overflow-hidden bg-slate-700 flex-shrink-0">
                        {directorResult.director.profile_path ? (
                          <Image
                            src={`https://image.tmdb.org/t/p/w200${directorResult.director.profile_path}`}
                            alt={directorResult.director.name}
                            width={64}
                            height={64}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                            No Photo
                          </div>
                        )}
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold text-white">{directorResult.director.name}</h3>
                        <p className="text-slate-400">Director • {directorResult.works.length} works found</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                      {worksToShow.map((work) => (
                        <Link key={work.id} href={`/explore/${getMediaType(work)}?id=${work.id}`} className="group">
                          <Card className="bg-slate-700/60 border-slate-600 hover:bg-slate-600/60 transition-colors">
                            <CardContent className="p-2">
                              <div className="aspect-[2/3] mb-2 rounded overflow-hidden bg-slate-800">
                                <Image
                                  src={getPosterUrl(work.poster_path) || "/placeholder.svg"}
                                  alt={getTitle(work)}
                                  width={150}
                                  height={225}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                />
                              </div>
                              <h4 className="text-white text-sm font-medium line-clamp-2 mb-1">{getTitle(work)}</h4>
                              <p className="text-slate-400 text-xs">{getReleaseDate(work)?.split("-")[0] || "N/A"}</p>
                            </CardContent>
                          </Card>
                        </Link>
                      ))}
                    </div>

                    {directorResult.works.length > 5 && (
                      <div className="mt-4 text-center">
                        <button
                          onClick={() => toggleDirectorExpansion(directorResult.director.id)}
                          className="text-purple-400 hover:text-purple-300 text-sm transition-colors cursor-pointer"
                        >
                          {isExpanded
                            ? `Show less works by ${directorResult.director.name}`
                            : `+${directorResult.works.length - 5} more works by ${directorResult.director.name}`}
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {isLoading && results.length === 0 && directorResults.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-white">Loading...</div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4 mb-8">
              {results.map((item) => (
                <Card
                  key={`${getMediaType(item)}-${item.id}`}
                  className="bg-slate-800/80 border-slate-600 backdrop-blur-sm hover:bg-slate-700/80 transition-colors group"
                >
                  <CardContent className="p-0">
                    <Link href={`/explore/${getMediaType(item)}?id=${item.id}`}>
                      <div className="relative aspect-[2/3] overflow-hidden rounded-t-lg">
                        <Image
                          src={getPosterUrl(item.poster_path) || "/placeholder.svg"}
                          alt={getTitle(item)}
                          fill
                          className="object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute top-2 right-2">
                          <Badge variant="secondary" className="bg-black/50 text-white text-xs">
                            {getMediaType(item) === "movie" ? "Movie" : "TV"}
                          </Badge>
                        </div>
                        <div className="absolute bottom-2 left-2 right-2">
                          <div className="flex items-center gap-1 text-white text-xs">
                            <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                            <span>{item.vote_average?.toFixed(1) || "N/A"}</span>
                          </div>
                        </div>
                      </div>
                    </Link>
                    <div className="p-2 sm:p-3">
                      <h3 className="text-slate-200 font-medium text-xs sm:text-sm mb-1 line-clamp-2">
                        {getTitle(item)}
                      </h3>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1 text-slate-400 text-xs">
                          <Calendar className="h-3 w-3" />
                          <span>{getReleaseDate(item)?.split("-")[0] || "TBA"}</span>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 p-0 text-purple-400 hover:text-purple-300 hover:bg-white/10"
                          onClick={() => {
                            setSelectedItem(item)
                            setShowAddToListDialog(true)
                          }}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {currentPage < totalPages && (
              <div className="text-center">
                <Button
                  onClick={loadMore}
                  disabled={isLoading}
                  className="bg-purple-600 hover:bg-purple-700 w-full sm:w-auto h-12 sm:h-10"
                >
                  {isLoading ? "Loading..." : "Load More"}
                </Button>
              </div>
            )}
          </>
        )}

        <Dialog open={showAddToListDialog} onOpenChange={setShowAddToListDialog}>
          <DialogContent className="bg-slate-900 border-slate-700">
            <DialogHeader>
              <DialogTitle className="text-white">Add to List</DialogTitle>
            </DialogHeader>
            {selectedItem && (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="relative w-16 h-24 overflow-hidden rounded">
                    <Image
                      src={getPosterUrl(selectedItem.poster_path) || "/placeholder.svg"}
                      alt={getTitle(selectedItem)}
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div>
                    <h3 className="text-white font-medium">{getTitle(selectedItem)}</h3>
                    <p className="text-slate-400 text-sm">
                      {getMediaType(selectedItem) === "movie" ? "Movie" : "TV Show"} •{" "}
                      {getReleaseDate(selectedItem)?.split("-")[0] || "TBA"}
                    </p>
                  </div>
                </div>
                <div className="space-y-2">
                  <h4 className="text-white font-medium">Select a list:</h4>
                  {userLists.length === 0 ? (
                    <div className="text-center py-4">
                      <p className="text-slate-400 text-sm mb-2">No lists found</p>
                      <Button
                        asChild
                        variant="outline"
                        className="border-white/20 text-white hover:bg-white/10 bg-transparent"
                      >
                        <Link href="/lists">Create a List</Link>
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {userLists.map((list) => (
                        <Button
                          key={list.id}
                          variant="outline"
                          className="w-full justify-start border-white/20 text-white hover:bg-white/10 bg-transparent"
                          onClick={() => addToList(list.id)}
                          disabled={isAddingToList}
                        >
                          <div className="flex items-center gap-2">
                            {list.type === "wishlist" ? "📚" : "❤️"}
                            <span>{list.name}</span>
                          </div>
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>

      <MobileNavigation />
    </div>
  )
}

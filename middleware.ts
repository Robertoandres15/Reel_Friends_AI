import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Movie and TV pages are public so shared links work without an account.
const PUBLIC_TITLE_PATHS = ["/explore/movie", "/explore/tv"];

export async function middleware(request: NextRequest) {
  // Skip middleware for static files, API routes, and auth pages
  if (
    request.nextUrl.pathname.startsWith("/_next") ||
    request.nextUrl.pathname.startsWith("/api") ||
    request.nextUrl.pathname.startsWith("/auth") ||
    request.nextUrl.pathname.startsWith("/_vercel") ||
    request.nextUrl.pathname.startsWith("/support") ||
    request.nextUrl.pathname.startsWith("/legal") ||
    request.nextUrl.pathname.includes(".") ||
    request.nextUrl.pathname === "/"
  ) {
    return NextResponse.next();
  }

  const isPublicTitle = PUBLIC_TITLE_PATHS.includes(request.nextUrl.pathname);

  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  // If there's an error (like user_not_found), clear auth cookies and redirect to login
  // (public title pages still load, just signed out)
  if (error && error.message !== "Auth session missing!") {
    console.log("[v0] Auth error in middleware:", error.message);

    // Create a response that clears all Supabase auth cookies
    const url = request.nextUrl.clone();

    url.pathname = "/auth/login";
    const response = isPublicTitle
      ? NextResponse.next({ request })
      : NextResponse.redirect(url);

    // Clear all Supabase auth cookies
    const cookiesToClear = request.cookies
      .getAll()
      .filter(
        (cookie) =>
          cookie.name.startsWith("sb-") || cookie.name.includes("supabase"),
      );

    cookiesToClear.forEach((cookie) => {
      response.cookies.delete(cookie.name);
    });

    return response;
  }

  if (
    !user &&
    !isPublicTitle &&
    !request.nextUrl.pathname.startsWith("/login") &&
    !request.nextUrl.pathname.startsWith("/auth") &&
    !request.nextUrl.pathname.startsWith("/signup") &&
    !request.nextUrl.pathname.startsWith("/legal") &&
    !request.nextUrl.pathname.startsWith("/support") &&
    request.nextUrl.pathname !== "/"
  ) {
    const url = request.nextUrl.clone();

    url.pathname = "/auth/login";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - images - .svg, .png, .jpg, .jpeg, .gif, .webp
     * Feel free to modify this pattern to include more paths.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}'	
  ],
  theme: {
  	extend: {
		// Beyond Tailwind's xs / sm / base / lg, these are the only text sizes in the app.
		fontSize: {
			heading: ['1.375rem', { lineHeight: '1.3', letterSpacing: '-0.01em' }],
			title: ['1.875rem', { lineHeight: '1.2', letterSpacing: '-0.015em' }],
			display: ['clamp(1.875rem, 6vw, 2.75rem)', { lineHeight: '1.1', letterSpacing: '-0.02em' }],
			reading: ['1.1875rem', { lineHeight: '1.72' }],
			short: ['clamp(1.3125rem, 4vw, 1.75rem)', { lineHeight: '1.5', letterSpacing: '-0.01em' }]
		},
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		},
  		colors: {
			blurple: {
				DEFAULT: 'rgb(var(--blurple) / <alpha-value>)',
				foreground: 'rgb(var(--blurple-foreground) / <alpha-value>)'
			},
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			chart: {
  				'1': 'hsl(var(--chart-1))',
  				'2': 'hsl(var(--chart-2))',
  				'3': 'hsl(var(--chart-3))',
  				'4': 'hsl(var(--chart-4))',
  				'5': 'hsl(var(--chart-5))'
  			}
  		}
  	}
  },
  plugins: [
	require("tailwindcss-animate"),
	require('@tailwindcss/typography'),
  ],
}


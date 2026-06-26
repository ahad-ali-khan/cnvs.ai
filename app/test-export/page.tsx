// NOTE: This component was extracted from the DOM.
// - Interactive props (like framer-motion 'whileHover') cannot be extracted and must be re-added.
// - All CSS/Tailwind styles (gradients, shadows, spacing) are preserved.
export default function HeroComponent() {
    return (
        <main>
            <section data-component="Hero" className="relative min-h-screen flex items-center justify-center overflow-hidden">
                <div className="absolute inset-0 z-0">
                    <img src="https://images.unsplash.com/photo-1550684848-fac1c5b4e853?q=80&amp;w=2070&amp;auto=format&amp;fit=crop" className="w-full h-full object-cover opacity-40 scale-110" alt="Abstract Fluid" />
                    <div className="absolute inset-0 bg-gradient-to-b from-void via-transparent to-void">
                    </div>
                    <div className="absolute inset-0 bg-noise opacity-20">
                    </div>
                </div>
                <div className="relative z-10 container mx-auto px-6 text-center">
                    <div style={{ "opacity": "1", "transform": "none" }}>
                        <p className="font-mono text-neuro-accent mb-6 tracking-[0.2em] text-sm uppercase">
                            Cognitive Architecture
                        </p>
                        <h1 className="text-[12vw] leading-[0.85] font-serif tracking-tighter mix-blend-overlay text-white">
                            WORDS
                            <br />
                            <span className="italic font-light opacity-80">
                                THAT
                            </span>
                            <br />
                            REWIRE
                        </h1>
                    </div>
                </div>
                <div className="absolute bottom-12 right-12 hidden md:block w-64 text-xs font-mono text-gray-400 text-right">
                    <p>
                        SCROLL TO INITIATE SEQUENCE
                    </p>
                    <div className="w-full h-[1px] bg-white/20 mt-2 relative overflow-hidden">
                        <div className="absolute inset-0 bg-neuro-accent w-1/2" style={{ "transform": "translateX(30.95%) translateZ(0px)" }}>
                        </div>
                    </div>
                </div>
            </section>
            <section id="philosophy" data-component="Philosophy" className="py-32 relative bg-void">
                <div className="container mx-auto px-6 grid grid-cols-1 md:grid-cols-12 gap-12 items-center">
                    <div className="md:col-span-7 z-10">
                        <h2 className="text-5xl md:text-7xl font-serif mb-12 leading-tight" style={{ "opacity": "0" }}>
                            We don't write for
                            <br />
                            <span className="text-gray-600 italic">
                                eyes.
                            </span>
                            We write
                            <br />
                            for the
                            <span className="text-neuro-accent">
                                amygdala.
                            </span>
                        </h2>
                        <div className="space-y-8 max-w-xl text-lg text-gray-400 font-light leading-relaxed">
                            <p>
                                95% of purchasing decisions happen in the subconscious. Your customers feel before they think.
                            </p>
                            <p className="">
                                Cortex combines
                                <span className="text-white font-medium">
                                    behavioral economics
                                </span>
                                with
                                <span className="text-white font-medium">
                                    narrative theory
                                </span>
                                to create content that bypasses skepticism and triggers instinctual trust.
                            </p>
                            <div className="grid grid-cols-2 gap-4 mt-8 pt-8 border-t border-white/10">
                                <div>
                                    <h4 className="text-white font-mono text-sm mb-2">
                                        PRIMING EFFECT
                                    </h4>
                                    <p className="text-sm">
                                        Strategic vocabulary that prepares the mind for conversion.
                                    </p>
                                </div>
                                <div>
                                    <h4 className="text-white font-mono text-sm mb-2">
                                        COGNITIVE EASE
                                    </h4>
                                    <p className="text-sm">
                                        Fluent structures that reduce mental load and increase truth perception.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="md:col-span-5 h-[600px] relative rounded-t-full overflow-hidden border border-white/10">
                        <img src="https://images.unsplash.com/photo-1620121692029-d088224ddc74?q=80&amp;w=2000&amp;auto=format&amp;fit=crop" className="absolute inset-0 w-full h-full object-cover grayscale hover:grayscale-0 transition-all duration-700" alt="Brain Structure Art" />
                        <div className="absolute inset-0 bg-gradient-to-t from-void to-transparent">
                        </div>
                        <div className="absolute bottom-8 left-8">
                            <span className="bg-white/10 backdrop-blur-md px-3 py-1 rounded-full text-xs font-mono border border-white/10">
                                FIG 1.0: SYNAPTIC MAPPING
                            </span>
                        </div>
                    </div>
                </div>
            </section>
            <section id="services" className="relative h-[300vh] bg-paper text-void">
                <div className="sticky top-0 h-screen flex items-center overflow-hidden">
                    <div className="absolute top-12 left-12 z-10">
                        <h3 className="text-4xl font-serif">
                            Intervention
                            <br />
                            Protocols
                        </h3>
                    </div>
                    <div className="flex gap-12 px-12 md:px-32" style={{ "transform": "translateX(1%) translateZ(0px)" }}>
                        <div className="group relative w-[80vw] md:w-[600px] h-[70vh] flex-shrink-0 bg-white border border-gray-200 overflow-hidden cursor-none" data-hoverable="true">
                            <div className="absolute inset-0 overflow-hidden">
                                <img src="https://images.unsplash.com/photo-1550751827-4bd374c3f58b?q=80&amp;w=2070&amp;auto=format&amp;fit=crop" alt="Neuro-Copywriting" className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-700 ease-out" />
                                <div className="absolute inset-0 bg-black/10 group-hover:bg-black/0 transition-colors">
                                </div>
                            </div>
                            <div className="absolute bottom-0 left-0 w-full p-8 bg-white/90 backdrop-blur-xl border-t border-gray-100 transform translate-y-2 group-hover:translate-y-0 transition-transform duration-500">
                                <div className="flex justify-between items-end">
                                    <div>
                                        <span className="text-xs font-mono text-gray-500 mb-2 block">
                                            01
                                        </span>
                                        <h3 className="text-3xl font-serif mb-2">
                                            Neuro-Copywriting
                                        </h3>
                                        <p className="text-sm font-sans text-gray-600 max-w-xs">
                                            Landing pages engineered for dopamine release.
                                        </p>
                                    </div>
                                    <button className="w-10 h-10 rounded-full border border-gray-300 flex items-center justify-center group-hover:bg-void group-hover:text-white transition-colors">
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <line x1="5" y1="12" x2="19" y2="12">
                                            </line>
                                            <polyline points="12 5 19 12 12 19">
                                            </polyline>
                                        </svg>
                                    </button>
                                </div>
                            </div>
                        </div>
                        <div className="group relative w-[80vw] md:w-[600px] h-[70vh] flex-shrink-0 bg-white border border-gray-200 overflow-hidden cursor-none" data-hoverable="true">
                            <div className="absolute inset-0 overflow-hidden">
                                <img src="https://images.unsplash.com/photo-1493612276216-ee3925520721?q=80&amp;w=1964&amp;auto=format&amp;fit=crop" alt="Brand Voice DNA" className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-700 ease-out" />
                                <div className="absolute inset-0 bg-black/10 group-hover:bg-black/0 transition-colors">
                                </div>
                            </div>
                            <div className="absolute bottom-0 left-0 w-full p-8 bg-white/90 backdrop-blur-xl border-t border-gray-100 transform translate-y-2 group-hover:translate-y-0 transition-transform duration-500">
                                <div className="flex justify-between items-end">
                                    <div>
                                        <span className="text-xs font-mono text-gray-500 mb-2 block">
                                            02
                                        </span>
                                        <h3 className="text-3xl font-serif mb-2">
                                            Brand Voice DNA
                                        </h3>
                                        <p className="text-sm font-sans text-gray-600 max-w-xs">
                                            Codifying your identity into a linguistic system.
                                        </p>
                                    </div>
                                    <button className="w-10 h-10 rounded-full border border-gray-300 flex items-center justify-center group-hover:bg-void group-hover:text-white transition-colors">
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <line x1="5" y1="12" x2="19" y2="12">
                                            </line>
                                            <polyline points="12 5 19 12 12 19">
                                            </polyline>
                                        </svg>
                                    </button>
                                </div>
                            </div>
                        </div>
                        <div className="group relative w-[80vw] md:w-[600px] h-[70vh] flex-shrink-0 bg-white border border-gray-200 overflow-hidden cursor-none" data-hoverable="true">
                            <div className="absolute inset-0 overflow-hidden">
                                <img src="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&amp;w=1964&amp;auto=format&amp;fit=crop" alt="Psychological Email" className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-700 ease-out" />
                                <div className="absolute inset-0 bg-black/10 group-hover:bg-black/0 transition-colors">
                                </div>
                            </div>
                            <div className="absolute bottom-0 left-0 w-full p-8 bg-white/90 backdrop-blur-xl border-t border-gray-100 transform translate-y-2 group-hover:translate-y-0 transition-transform duration-500">
                                <div className="flex justify-between items-end">
                                    <div>
                                        <span className="text-xs font-mono text-gray-500 mb-2 block">
                                            03
                                        </span>
                                        <h3 className="text-3xl font-serif mb-2">
                                            Psychological Email
                                        </h3>
                                        <p className="text-sm font-sans text-gray-600 max-w-xs">
                                            Sequences based on the Zeigarnik Effect.
                                        </p>
                                    </div>
                                    <button className="w-10 h-10 rounded-full border border-gray-300 flex items-center justify-center group-hover:bg-void group-hover:text-white transition-colors">
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <line x1="5" y1="12" x2="19" y2="12">
                                            </line>
                                            <polyline points="12 5 19 12 12 19">
                                            </polyline>
                                        </svg>
                                    </button>
                                </div>
                            </div>
                        </div>
                        <div className="group relative w-[80vw] md:w-[600px] h-[70vh] flex-shrink-0 bg-white border border-gray-200 overflow-hidden cursor-none" data-hoverable="true">
                            <div className="absolute inset-0 overflow-hidden">
                                <img src="https://images.unsplash.com/photo-1507643179173-61b041ed6936?q=80&amp;w=1887&amp;auto=format&amp;fit=crop" alt="Editorial Strategy" className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-700 ease-out" />
                                <div className="absolute inset-0 bg-black/10 group-hover:bg-black/0 transition-colors">
                                </div>
                            </div>
                            <div className="absolute bottom-0 left-0 w-full p-8 bg-white/90 backdrop-blur-xl border-t border-gray-100 transform translate-y-2 group-hover:translate-y-0 transition-transform duration-500">
                                <div className="flex justify-between items-end">
                                    <div>
                                        <span className="text-xs font-mono text-gray-500 mb-2 block">
                                            04
                                        </span>
                                        <h3 className="text-3xl font-serif mb-2">
                                            Editorial Strategy
                                        </h3>
                                        <p className="text-sm font-sans text-gray-600 max-w-xs">
                                            Thought leadership that builds authority bias.
                                        </p>
                                    </div>
                                    <button className="w-10 h-10 rounded-full border border-gray-300 flex items-center justify-center group-hover:bg-void group-hover:text-white transition-colors">
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <line x1="5" y1="12" x2="19" y2="12">
                                            </line>
                                            <polyline points="12 5 19 12 12 19">
                                            </polyline>
                                        </svg>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
            <section id="work" className="py-32 bg-void text-paper relative z-10">
                <div className="container mx-auto px-6">
                    <div className="flex items-end justify-between mb-24 border-b border-white/10 pb-8">
                        <h2 className="text-6xl md:text-8xl font-serif">
                            Selected
                            <br />
                            <span className="text-stroke">
                                Stimuli
                            </span>
                        </h2>
                        <span className="font-mono text-sm hidden md:block">
                            CASE STUDIES 2023-24
                        </span>
                    </div>
                    <div className="space-y-0">
                        <div className="group border-b border-white/10 py-16 flex flex-col md:flex-row justify-between items-start md:items-center relative overflow-hidden" data-hoverable="true">
                            <div className="absolute inset-0 bg-neuro-blue/10 translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-in-out">
                            </div>
                            <div className="relative z-10">
                                <h3 className="text-4xl md:text-6xl font-serif group-hover:translate-x-4 transition-transform duration-500">
                                    AURA FINANCE
                                </h3>
                                <p className="font-mono text-sm text-gray-500 mt-2 group-hover:translate-x-4 transition-transform duration-500 delay-75">
                                    Rebrand &amp; Copy
                                </p>
                            </div>
                            <div className="relative z-10 mt-4 md:mt-0 flex items-center gap-4">
                                <span className="font-mono text-neuro-accent">
                                    +45% Conv.
                                </span>
                                <span className="w-12 h-12 rounded-full border border-white/20 flex items-center justify-center group-hover:bg-white group-hover:text-void transition-all duration-300">
                                    <div className="-rotate-45">
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="">
                                            <line x1="5" y1="12" x2="19" y2="12" className="">
                                            </line>
                                            <polyline points="12 5 19 12 12 19" className="">
                                            </polyline>
                                        </svg>
                                    </div>
                                </span>
                            </div>
                        </div>
                        <div className="group border-b border-white/10 py-16 flex flex-col md:flex-row justify-between items-start md:items-center relative overflow-hidden" data-hoverable="true">
                            <div className="absolute inset-0 bg-neuro-blue/10 translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-in-out">
                            </div>
                            <div className="relative z-10">
                                <h3 className="text-4xl md:text-6xl font-serif group-hover:translate-x-4 transition-transform duration-500">
                                    NEURAL LINK
                                </h3>
                                <p className="font-mono text-sm text-gray-500 mt-2 group-hover:translate-x-4 transition-transform duration-500 delay-75">
                                    Technical Papers
                                </p>
                            </div>
                            <div className="relative z-10 mt-4 md:mt-0 flex items-center gap-4">
                                <span className="font-mono text-neuro-accent">
                                    Series A
                                </span>
                                <span className="w-12 h-12 rounded-full border border-white/20 flex items-center justify-center group-hover:bg-white group-hover:text-void transition-all duration-300">
                                    <div className="-rotate-45">
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <line x1="5" y1="12" x2="19" y2="12">
                                            </line>
                                            <polyline points="12 5 19 12 12 19">
                                            </polyline>
                                        </svg>
                                    </div>
                                </span>
                            </div>
                        </div>
                        <div className="group border-b border-white/10 py-16 flex flex-col md:flex-row justify-between items-start md:items-center relative overflow-hidden" data-hoverable="true">
                            <div className="absolute inset-0 bg-neuro-blue/10 translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-in-out">
                            </div>
                            <div className="relative z-10">
                                <h3 className="text-4xl md:text-6xl font-serif group-hover:translate-x-4 transition-transform duration-500">
                                    VELVET SPACE
                                </h3>
                                <p className="font-mono text-sm text-gray-500 mt-2 group-hover:translate-x-4 transition-transform duration-500 delay-75">
                                    Campaign Narrative
                                </p>
                            </div>
                            <div className="relative z-10 mt-4 md:mt-0 flex items-center gap-4">
                                <span className="font-mono text-neuro-accent">
                                    Viral
                                </span>
                                <span className="w-12 h-12 rounded-full border border-white/20 flex items-center justify-center group-hover:bg-white group-hover:text-void transition-all duration-300">
                                    <div className="-rotate-45">
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <line x1="5" y1="12" x2="19" y2="12">
                                            </line>
                                            <polyline points="12 5 19 12 12 19">
                                            </polyline>
                                        </svg>
                                    </div>
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
            <footer id="contact" className="bg-paper text-void pt-32 pb-12 rounded-t-[3rem] -mt-12 relative z-20">
                <div className="container mx-auto px-6">
                    <div className="grid md:grid-cols-2 gap-16 mb-24">
                        <div>
                            <h2 className="text-5xl md:text-7xl font-serif mb-8">
                                Ready to influence?
                            </h2>
                            <p className="text-xl font-light max-w-md mb-8">
                                Let's apply the science of persuasion to your brand. The mind is waiting.
                            </p>
                            <a href="#" className="inline-flex items-center gap-3 text-lg font-mono border-b border-black pb-1 hover:text-neuro-blue hover:border-neuro-blue transition-colors" data-hoverable="true">
                                START PROJECT
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="5" y1="12" x2="19" y2="12">
                                    </line>
                                    <polyline points="12 5 19 12 12 19">
                                    </polyline>
                                </svg>
                            </a>
                        </div>
                        <div className="flex flex-col justify-end items-end text-right">
                            <div className="text-sm font-mono space-y-2">
                                <p>
                                    hello@cortex.agency
                                </p>
                                <p className="">
                                    +1 (000) 929 22
                                </p>
                                <p className="">
                                    New York / London / Tokyo
                                </p>
                            </div>
                        </div>
                    </div>
                    <div className="flex justify-between items-end border-t border-gray-300 pt-8">
                        <div className="text-[12vw] font-serif leading-none opacity-10 select-none">
                            CORTEX
                        </div>
                        <div className="flex gap-6 mb-4">
                            <a href="#" className="text-sm font-mono hover:underline">
                                LN
                            </a>
                            <a href="#" className="text-sm font-mono hover:underline">
                                IG
                            </a>
                            <a href="#" className="text-sm font-mono hover:underline">
                                TW
                            </a>
                        </div>
                    </div>
                </div>
            </footer>
        </main>
    );
}